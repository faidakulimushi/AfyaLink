jest.mock('../models/Patient');
jest.mock('../models/FundraisingCampaign');
jest.mock('../models/Donation');
jest.mock('../utils/logger');
jest.mock('../services/mpesaService');
jest.mock('../services/stripeService');
jest.mock('../services/fundraisingService', () => ({
  createTransactionReference: jest.fn(),
  getRaisedAmounts: jest.fn(),
  toPublicCampaign: jest.fn(),
  settleDonation: jest.fn(),
  failDonation: jest.fn(),
}));

const Donation = require('../models/Donation');
const Patient = require('../models/Patient');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const request = require('supertest');
const app = require('../app');
const mpesaService = require('../services/mpesaService');
const stripeService = require('../services/stripeService');
const {
  createTransactionReference,
  getRaisedAmounts,
  settleDonation,
  toPublicCampaign,
} = require('../services/fundraisingService');
const {
  createCampaign,
  getMyDonations,
  initiateDonation,
  mpesaCallback,
  stripeWebhook,
} = require('./fundraisingController');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('fundraising payment confirmations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    settleDonation.mockResolvedValue({ settled: true });
  });

  describe('public fundraising campaign listing', () => {
    beforeEach(() => {
      jest.clearAllMocks();
      FundraisingCampaign.aggregate.mockResolvedValue([{
        metadata: [{ total: 1 }],
        campaigns: [{ _id: { toString: () => 'campaign-id' } }],
      }]);
      getRaisedAmounts.mockResolvedValue(new Map());
      toPublicCampaign.mockReturnValue({ id: 'campaign-id', patientName: 'A patient' });
    });

    it('only lists active campaigns with both verification checks and confirmed consent', async () => {
      const response = await request(app).get('/api/fundraising/campaigns');

      expect(response.status).toBe(200);
      expect(response.body.campaigns).toEqual([{ id: 'campaign-id', patientName: 'A patient' }]);
      expect(FundraisingCampaign.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
        expect.objectContaining({
          $match: expect.objectContaining({
            status: 'active',
            patientVerificationStatus: 'verified',
            requestVerificationStatus: 'verified',
            'consent.confirmed': true,
          }),
        }),
      ]));
      expect(FundraisingCampaign.aggregate.mock.calls[0][0]).toEqual(expect.arrayContaining([
        expect.objectContaining({ $match: { 'patient.isActive': true } }),
      ]));
    });

    it('searches only consent-approved public fields and paginates results', async () => {
      Patient.distinct.mockResolvedValue(['patient-id']);

      const response = await request(app)
        .get('/api/fundraising/campaigns')
        .query({ search: 'Sara', page: '2', limit: '5' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(expect.objectContaining({
        total: 1,
        page: 2,
        pages: 1,
      }));
      expect(Patient.distinct).toHaveBeenCalledWith('_id', {
        fullName: /Sara/i,
        isActive: true,
      });

      const pipeline = FundraisingCampaign.aggregate.mock.calls[0][0];
      const filter = pipeline[0].$match;
      expect(filter.$or).toEqual(expect.arrayContaining([
        { title: /Sara/i, 'consent.campaignTitle': true },
        { medicalCondition: /Sara/i, 'consent.medicalCondition': true },
        { story: /Sara/i, 'consent.story': true },
        { patient: { $in: ['patient-id'] }, 'consent.patientName': true },
      ]));
      const campaignStages = pipeline.find((stage) => stage.$facet).$facet.campaigns;
      expect(campaignStages[1].$skip).toBe(5);
      expect(campaignStages[2].$limit).toBe(5);
    });

    it('rejects invalid pagination and excessive search input', async () => {
      const invalidPage = await request(app)
        .get('/api/fundraising/campaigns')
        .query({ page: '0' });
      const longSearch = await request(app)
        .get('/api/fundraising/campaigns')
        .query({ search: 'x'.repeat(101) });

      expect(invalidPage.status).toBe(400);
      expect(longSearch.status).toBe(400);
      expect(FundraisingCampaign.aggregate).not.toHaveBeenCalled();
    });
  });

  describe('fundraising campaign and payment form separation', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('requires fundraising consent and reports it without attempting payment', async () => {
      const req = {
        body: {
          patientId: '507f1f77bcf86cd799439011',
          title: 'Care support',
          goalAmountKes: 5000,
        },
        user: { _id: 'staff-id' },
        facilityFilter: {},
      };
      const res = createResponse();

      await createCampaign(req, res, jest.fn());

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        message: 'Explicit patient or representative consent is required before creating a campaign.',
      }));
      expect(FundraisingCampaign.create).not.toHaveBeenCalled();
      expect(Donation.create).not.toHaveBeenCalled();
      expect(mpesaService.initiateStkPush).not.toHaveBeenCalled();
      expect(stripeService.createDonationCheckout).not.toHaveBeenCalled();
    });

    it('saves a consented campaign as a draft without creating a donation', async () => {
      const patientId = '507f1f77bcf86cd799439011';
      const facilityId = '507f1f77bcf86cd799439012';
      const campaign = { _id: 'campaign-id', status: 'draft' };
      Patient.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue({ _id: patientId, facilityId }),
      });
      FundraisingCampaign.create.mockResolvedValue(campaign);
      const req = {
        body: {
          patientId,
          title: 'Care support',
          goalAmountKes: 5000,
          consent: { confirmed: true, authority: 'patient' },
        },
        user: { _id: 'staff-id' },
        facilityFilter: {},
      };
      const res = createResponse();

      await createCampaign(req, res, jest.fn());

      expect(res.status).toHaveBeenCalledWith(201);
      expect(FundraisingCampaign.create).toHaveBeenCalledWith(expect.objectContaining({
        patient: patientId,
        facilityId,
        consent: expect.objectContaining({ confirmed: true, authority: 'patient' }),
      }));
      expect(Donation.create).not.toHaveBeenCalled();
      expect(mpesaService.initiateStkPush).not.toHaveBeenCalled();
      expect(stripeService.createDonationCheckout).not.toHaveBeenCalled();
    });

    it('initiates a separate card payment without any fundraising-form checkbox field', async () => {
      const previousStripeSecret = process.env.STRIPE_SECRET_KEY;
      const previousStripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      process.env.STRIPE_SECRET_KEY = 'test-secret';
      process.env.STRIPE_WEBHOOK_SECRET = 'test-webhook-secret';

      try {
        const campaign = {
          _id: 'campaign-id',
          facilityId: 'facility-id',
          status: 'active',
          patientVerificationStatus: 'verified',
          requestVerificationStatus: 'verified',
          consent: { confirmed: true },
          patient: { isActive: true },
        };
        const donation = {
          _id: 'donation-id',
          reference: 'AFY-TEST-PAYMENT',
          status: 'pending',
          method: 'stripe',
          save: jest.fn().mockResolvedValue(undefined),
        };
        Donation.findOne.mockReturnValue({
          select: jest.fn().mockResolvedValue(null),
        });
        FundraisingCampaign.findOne.mockReturnValue({
          populate: jest.fn().mockResolvedValue(campaign),
        });
        Donation.create.mockResolvedValue(donation);
        createTransactionReference.mockReturnValue(donation.reference);
        stripeService.createDonationCheckout.mockResolvedValue({
          id: 'cs_test_123',
          url: 'https://checkout.example.test/session',
        });
        const req = {
          body: { campaignId: '507f1f77bcf86cd799439013', amountKes: 500, method: 'stripe' },
          user: { _id: 'donor-id', email: 'donor@example.test' },
          get: jest.fn().mockReturnValue('payment-test-key-0001'),
        };
        const res = createResponse();

        await initiateDonation(req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(201);
        expect(Donation.create).toHaveBeenCalledWith(expect.objectContaining({
          amountKes: 500,
          method: 'stripe',
          donor: 'donor-id',
        }));
        expect(stripeService.createDonationCheckout).toHaveBeenCalled();
        expect(mpesaService.initiateStkPush).not.toHaveBeenCalled();
      } finally {
        if (previousStripeSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
        else process.env.STRIPE_SECRET_KEY = previousStripeSecret;
        if (previousStripeWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
        else process.env.STRIPE_WEBHOOK_SECRET = previousStripeWebhookSecret;
      }
    });
  });

  describe('donor contribution history', () => {
    beforeEach(() => {
      jest.clearAllMocks();
    });

    it('returns only the logged-in donor records, all-time successful totals, and complete pagination metadata', async () => {
      const query = {
        select: jest.fn(),
        populate: jest.fn(),
        sort: jest.fn(),
        skip: jest.fn(),
        limit: jest.fn(),
        lean: jest.fn(),
      };
      query.select.mockReturnValue(query);
      query.populate.mockReturnValue(query);
      query.sort.mockReturnValue(query);
      query.skip.mockReturnValue(query);
      query.limit.mockReturnValue(query);
      query.lean.mockResolvedValue([
        {
          _id: 'donation-success',
          reference: 'AFY-SUCCESS-1',
          amountKes: 500,
          method: 'mpesa',
          status: 'successful',
          createdAt: new Date('2026-12-01T10:00:00.000Z'),
          confirmedAt: new Date('2026-12-01T10:01:00.000Z'),
          campaign: {
            _id: 'campaign-public',
            title: 'Patient-approved campaign',
            consent: { campaignTitle: true },
          },
        },
        {
          _id: 'donation-pending',
          reference: 'AFY-PENDING-1',
          amountKes: 250,
          method: 'stripe',
          status: 'pending',
          createdAt: new Date('2026-12-02T10:00:00.000Z'),
          campaign: {
            _id: 'campaign-private',
            title: 'Private campaign title',
            consent: { campaignTitle: false },
          },
        },
      ]);
      Donation.find.mockReturnValue(query);
      Donation.countDocuments.mockResolvedValue(27);
      Donation.aggregate.mockResolvedValue([
        { _id: null, totalAmountKes: 1250, donationCount: 3 },
      ]);
      const req = { user: { _id: 'donor-123' }, query: { page: '2', limit: '25' } };
      const res = createResponse();

      await getMyDonations(req, res, jest.fn());

      expect(Donation.find).toHaveBeenCalledWith({ donor: 'donor-123' });
      expect(query.skip).toHaveBeenCalledWith(25);
      expect(query.limit).toHaveBeenCalledWith(25);
      expect(Donation.countDocuments).toHaveBeenCalledWith({ donor: 'donor-123' });
      expect(Donation.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
        { $match: { donor: 'donor-123', status: 'successful' } },
      ]));
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        total: 27,
        page: 2,
        pages: 2,
        summary: { _id: null, totalAmountKes: 1250, donationCount: 3 },
        donations: expect.arrayContaining([
          expect.objectContaining({
            reference: 'AFY-SUCCESS-1',
            status: 'successful',
            amountKes: 500,
            method: 'mpesa',
            campaign: expect.objectContaining({ title: 'Patient-approved campaign' }),
          }),
          expect.objectContaining({
            reference: 'AFY-PENDING-1',
            status: 'pending',
            campaign: expect.objectContaining({ title: 'Medical support campaign' }),
          }),
        ]),
      }));
    });

    it('rejects invalid pagination without querying donation records', async () => {
      const res = createResponse();

      await getMyDonations(
        { user: { _id: 'donor-123' }, query: { page: '0' } },
        res,
        jest.fn()
      );

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Donation.find).not.toHaveBeenCalled();
      expect(Donation.aggregate).not.toHaveBeenCalled();
    });
  });

  it('does not settle an M-Pesa callback whose phone does not match the stored hash', async () => {
    const donation = {
      _id: 'donation-id',
      reference: 'AFY-TEST-1',
      method: 'mpesa',
      amountKes: 500,
      providerTransactionId: 'ws_CO_123',
      mpesaPhoneHash: 'expected-hash',
    };
    Donation.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(donation),
    });
    mpesaService.queryStkPush.mockResolvedValue({
      ResponseCode: '0',
      CheckoutRequestID: 'ws_CO_123',
      ResultCode: '0',
    });
    mpesaService.normalizeKenyanPhone.mockReturnValue('254712345678');
    mpesaService.hashKenyanPhone.mockReturnValue('different-hash');
    mpesaService.secureHashEquals.mockReturnValue(false);
    const req = {
      body: {
        Body: {
          stkCallback: {
            CheckoutRequestID: 'ws_CO_123',
            MerchantRequestID: 'merchant-123',
            ResultCode: 0,
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: 500 },
                { Name: 'PhoneNumber', Value: 254712345678 },
                { Name: 'MpesaReceiptNumber', Value: 'RCP123456' },
              ],
            },
          },
        },
      },
    };
    const res = createResponse();

    await mpesaCallback(req, res, jest.fn());

    expect(mpesaService.queryStkPush).toHaveBeenCalledWith('ws_CO_123');
    expect(settleDonation).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('settles an M-Pesa payment only after query and callback details match', async () => {
    const donation = {
      _id: 'donation-id',
      reference: 'AFY-TEST-2',
      method: 'mpesa',
      amountKes: 500,
      providerTransactionId: 'ws_CO_456',
      mpesaPhoneHash: 'matching-hash',
    };
    Donation.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(donation),
    });
    mpesaService.queryStkPush.mockResolvedValue({
      ResponseCode: '0',
      CheckoutRequestID: 'ws_CO_456',
      ResultCode: '0',
    });
    mpesaService.normalizeKenyanPhone.mockReturnValue('254712345678');
    mpesaService.hashKenyanPhone.mockReturnValue('matching-hash');
    mpesaService.secureHashEquals.mockReturnValue(true);
    const req = {
      body: {
        Body: {
          stkCallback: {
            CheckoutRequestID: 'ws_CO_456',
            MerchantRequestID: 'merchant-456',
            ResultCode: 0,
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: 500 },
                { Name: 'PhoneNumber', Value: 254712345678 },
                { Name: 'MpesaReceiptNumber', Value: 'RCP654321' },
              ],
            },
          },
        },
      },
    };
    const res = createResponse();

    await mpesaCallback(req, res, jest.fn());

    expect(settleDonation).toHaveBeenCalledWith({
      donation,
      method: 'mpesa',
      amountKes: 500,
      providerTransactionId: 'ws_CO_456',
      providerReceipt: 'RCP654321',
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('does not settle an M-Pesa donation without a provider receipt', async () => {
    Donation.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: 'donation-id',
        reference: 'AFY-TEST-NO-RECEIPT',
        method: 'mpesa',
        amountKes: 500,
        providerTransactionId: 'ws_CO_NO_RECEIPT',
        mpesaPhoneHash: 'matching-hash',
      }),
    });
    mpesaService.queryStkPush.mockResolvedValue({
      ResponseCode: '0',
      CheckoutRequestID: 'ws_CO_NO_RECEIPT',
      ResultCode: '0',
    });
    mpesaService.normalizeKenyanPhone.mockReturnValue('254712345678');
    mpesaService.hashKenyanPhone.mockReturnValue('matching-hash');
    mpesaService.secureHashEquals.mockReturnValue(true);
    const req = {
      body: {
        Body: {
          stkCallback: {
            CheckoutRequestID: 'ws_CO_NO_RECEIPT',
            ResultCode: 0,
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: 500 },
                { Name: 'PhoneNumber', Value: 254712345678 },
              ],
            },
          },
        },
      },
    };
    const res = createResponse();

    await mpesaCallback(req, res, jest.fn());

    expect(settleDonation).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('does not settle when the M-Pesa query response is not accepted', async () => {
    Donation.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: 'donation-id',
        reference: 'AFY-TEST-3',
        method: 'mpesa',
        amountKes: 500,
        providerTransactionId: 'ws_CO_789',
      }),
    });
    mpesaService.queryStkPush.mockResolvedValue({
      ResponseCode: '1',
      ResultCode: '0',
    });
    const req = {
      body: {
        Body: {
          stkCallback: {
            CheckoutRequestID: 'ws_CO_789',
            ResultCode: 0,
          },
        },
      },
    };
    const res = createResponse();

    await mpesaCallback(req, res, jest.fn());

    expect(settleDonation).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('rejects Stripe webhook requests with an invalid signature', async () => {
    stripeService.verifyWebhookEvent.mockImplementation(() => {
      throw new Error('signature mismatch');
    });
    const req = {
      body: Buffer.from('{}'),
      get: jest.fn().mockReturnValue('invalid'),
    };
    const res = createResponse();

    await stripeWebhook(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(settleDonation).not.toHaveBeenCalled();
  });

  it('passes the raw request body to Stripe signature verification', async () => {
    stripeService.verifyWebhookEvent.mockImplementation((payload, signature) => {
      expect(Buffer.isBuffer(payload)).toBe(true);
      expect(signature).toBe('test-signature');
      throw new Error('invalid test signature');
    });

    const response = await request(app)
      .post('/api/fundraising/stripe/webhook')
      .set('Content-Type', 'application/json')
      .set('Stripe-Signature', 'test-signature')
      .send('{"type":"test"}');

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/signature/i);
  });
});
