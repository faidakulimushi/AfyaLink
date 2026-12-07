jest.mock('../models/Patient');
jest.mock('../models/Facility');
jest.mock('../models/FundraisingCampaign');
jest.mock('../models/Donation');
jest.mock('../models/Payout');
jest.mock('../models/PayoutRecipient');
jest.mock('../models/FinancialAuditLog');
jest.mock('../utils/logger');
jest.mock('../services/mpesaService', () => ({
  secureTokenEquals: jest.fn(),
  normalizeKenyanPhone: jest.fn(),
  hashKenyanPhone: jest.fn(),
  secureHashEquals: jest.fn(),
  getB2cConfig: jest.fn(),
  initiateB2cPayout: jest.fn(),
}));
jest.mock('../services/payoutService', () => ({
  createPayoutReference: jest.fn(),
  getCampaignFinancialSummaries: jest.fn(),
  acquireCampaignPayoutLock: jest.fn(),
  releaseCampaignPayoutLock: jest.fn(),
  createFinancialAuditLog: jest.fn(),
}));
jest.mock('../services/notificationService', () => ({
  notifyFacilityRoles: jest.fn().mockResolvedValue(undefined),
  notifyUser: jest.fn().mockResolvedValue(undefined),
}));

const Payout = require('../models/Payout');
const PayoutRecipient = require('../models/PayoutRecipient');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const Patient = require('../models/Patient');
const request = require('supertest');
const app = require('../app');
const mpesaService = require('../services/mpesaService');
const payoutService = require('../services/payoutService');
const {
  createPayout,
  mpesaB2cResultCallback,
  mpesaB2cTimeoutCallback,
} = require('./payoutController');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('fundraising payout safeguards', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('protects payout administration endpoints from unauthenticated callers', async () => {
    const response = await request(app)
      .post('/api/fundraising/admin/payouts')
      .send({ amountKes: 500, confirmed: true });

    expect(response.status).toBe(401);
    expect(Payout.create).not.toHaveBeenCalled();
  });

  it('does not send a payout unless an administrator explicitly confirms it', async () => {
    const req = {
      body: {
        campaignId: '507f1f77bcf86cd799439011',
        recipientType: 'patient',
        recipientId: '507f1f77bcf86cd799439012',
        amountKes: 500,
      },
      get: jest.fn().mockReturnValue('payout-idempotency-key-001'),
      user: { _id: 'admin-id' },
      facilityFilter: {},
    };
    const res = createResponse();

    await createPayout(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      message: 'Explicit administrator authorization and payout confirmation are required.',
    }));
    expect(Payout.create).not.toHaveBeenCalled();
    expect(mpesaService.initiateB2cPayout).not.toHaveBeenCalled();
  });

  it('reserves an available-balance payout and leaves it pending after Safaricom accepts the request', async () => {
    const campaignId = '507f1f77bcf86cd799439011';
    const patientId = '507f1f77bcf86cd799439012';
    const facilityId = '507f1f77bcf86cd799439013';
    const campaign = {
      _id: campaignId,
      patient: patientId,
      facilityId,
    };
    const recipient = {
      recipientType: 'patient',
      recipientId: patientId,
      facilityId,
      recipientName: 'Test Patient',
      phoneHash: 'verified-hash',
      phoneLast4: '5678',
    };
    const payout = {
      _id: 'payout-id',
      reference: 'AFYP-TEST-REQUEST',
      campaign: campaignId,
      facilityId,
      recipientType: 'patient',
      recipientId: patientId,
      recipientName: 'Test Patient',
      recipientPhoneLast4: '5678',
      amountKes: 1250,
      status: 'pending',
    };
    const selectNull = { select: jest.fn().mockResolvedValue(null) };
    Payout.findOne.mockReturnValue(selectNull);
    PayoutRecipient.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(recipient),
    });
    FundraisingCampaign.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(campaign),
    });
    Patient.exists.mockResolvedValue(true);
    Payout.create.mockResolvedValue(payout);
    Payout.findOneAndUpdate.mockResolvedValue({
      ...payout,
      providerConversationId: 'conversation-test',
      providerOriginatorConversationId: 'originator-test',
    });
    mpesaService.normalizeKenyanPhone.mockReturnValue('254712345678');
    mpesaService.hashKenyanPhone.mockReturnValue('verified-hash');
    mpesaService.secureHashEquals.mockReturnValue(true);
    mpesaService.getB2cConfig.mockReturnValue({});
    mpesaService.initiateB2cPayout.mockResolvedValue({
      conversationId: 'conversation-test',
      originatorConversationId: 'originator-test',
    });
    payoutService.createPayoutReference.mockReturnValue(payout.reference);
    payoutService.acquireCampaignPayoutLock.mockResolvedValue('lock-token');
    payoutService.releaseCampaignPayoutLock.mockResolvedValue(undefined);
    payoutService.getCampaignFinancialSummaries.mockResolvedValue(new Map([
      [campaignId, { availableAmountKes: 5000 }],
    ]));
    payoutService.createFinancialAuditLog.mockResolvedValue(undefined);
    const req = {
      body: {
        campaignId,
        recipientType: 'patient',
        recipientId: patientId,
        phoneNumber: '0712345678',
        amountKes: 1250,
        confirmed: true,
      },
      get: jest.fn().mockReturnValue('payout-idempotency-key-001'),
      user: { _id: 'admin-id' },
      facilityFilter: { facilityId },
    };
    const res = createResponse();

    await createPayout(req, res, jest.fn());

    expect(payoutService.getCampaignFinancialSummaries).toHaveBeenCalledWith([campaignId]);
    expect(Payout.create).toHaveBeenCalledWith(expect.objectContaining({
      amountKes: 1250,
      status: 'pending',
      recipientPhoneLast4: '5678',
    }));
    expect(mpesaService.initiateB2cPayout).toHaveBeenCalledWith({
      amountKes: 1250,
      phoneNumber: '254712345678',
      reference: 'AFYP-TEST-REQUEST',
    });
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      payout: expect.objectContaining({ status: 'pending' }),
    }));
  });

  it('returns an existing idempotent payout without sending a second B2C request', async () => {
    const campaignId = '507f1f77bcf86cd799439011';
    const patientId = '507f1f77bcf86cd799439012';
    const existing = {
      reference: 'AFYP-EXISTING',
      campaign: campaignId,
      recipientType: 'patient',
      recipientId: patientId,
      recipientPhoneHash: 'same-hash',
      amountKes: 1250,
      status: 'pending',
    };
    Payout.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(existing),
    });
    mpesaService.normalizeKenyanPhone.mockReturnValue('254712345678');
    mpesaService.hashKenyanPhone.mockReturnValue('same-hash');
    mpesaService.secureHashEquals.mockReturnValue(true);
    const req = {
      body: {
        campaignId,
        recipientType: 'patient',
        recipientId: patientId,
        phoneNumber: '0712345678',
        amountKes: 1250,
        confirmed: true,
      },
      get: jest.fn().mockReturnValue('payout-idempotency-key-002'),
      user: { _id: 'admin-id' },
      facilityFilter: {},
    };
    const res = createResponse();

    await createPayout(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(200);
    expect(mpesaService.getB2cConfig).not.toHaveBeenCalled();
    expect(mpesaService.initiateB2cPayout).not.toHaveBeenCalled();
  });

  it('does not accept an unverified provider callback token', async () => {
    mpesaService.secureTokenEquals.mockReturnValue(false);
    const req = {
      query: { token: 'wrong-token' },
      body: { Result: { OriginatorConversationID: 'originator-1' } },
    };
    const res = createResponse();

    await mpesaB2cResultCallback(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(401);
    expect(Payout.findOne).not.toHaveBeenCalled();
    expect(Payout.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('marks a payout successful only when provider identifiers, amount, and receipt match', async () => {
    const payout = {
      _id: 'payout-id',
      reference: 'AFYP-TEST-1',
      facilityId: 'facility-id',
      campaign: 'campaign-id',
      recipientType: 'patient',
      recipientId: 'patient-id',
      recipientPhoneLast4: '5678',
      requestedBy: 'admin-id',
      amountKes: 1250,
      status: 'pending',
      providerConversationId: 'conversation-1',
      providerOriginatorConversationId: 'originator-1',
    };
    mpesaService.secureTokenEquals.mockReturnValue(true);
    Payout.findOne.mockResolvedValue(payout);
    Payout.findOneAndUpdate.mockResolvedValue({
      ...payout,
      status: 'successful',
      providerTransactionId: 'B2C-RECEIPT-1',
    });
    payoutService.createFinancialAuditLog.mockResolvedValue(undefined);
    const req = {
      query: { token: 'test-callback-token' },
      body: {
        Result: {
          ResultCode: 0,
          ConversationID: 'conversation-1',
          OriginatorConversationID: 'originator-1',
          ResultParameters: {
            ResultParameter: [
              { Key: 'TransactionAmount', Value: 1250 },
              { Key: 'TransactionReceipt', Value: 'B2C-RECEIPT-1' },
            ],
          },
        },
      },
    };
    const res = createResponse();

    await mpesaB2cResultCallback(req, res, jest.fn());

    expect(Payout.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'payout-id', status: 'pending' },
      expect.objectContaining({
        $set: expect.objectContaining({
          status: 'successful',
          providerTransactionId: 'B2C-RECEIPT-1',
          providerResultCode: '0',
        }),
      }),
      { new: true }
    );
    expect(payoutService.createFinancialAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      action: 'payout_provider_confirmed',
      providerTransactionId: 'B2C-RECEIPT-1',
      amountKes: 1250,
    }));
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('leaves a callback pending when the amount or provider receipt is missing', async () => {
    const payout = {
      _id: 'payout-id',
      reference: 'AFYP-TEST-2',
      amountKes: 1250,
      status: 'pending',
      providerConversationId: 'conversation-2',
      providerOriginatorConversationId: 'originator-2',
    };
    mpesaService.secureTokenEquals.mockReturnValue(true);
    Payout.findOne.mockResolvedValue(payout);
    const req = {
      query: { token: 'test-callback-token' },
      body: {
        Result: {
          ResultCode: 0,
          ConversationID: 'conversation-2',
          OriginatorConversationID: 'originator-2',
          ResultParameters: {
            ResultParameter: [{ Key: 'TransactionAmount', Value: 1000 }],
          },
        },
      },
    };
    const res = createResponse();

    await mpesaB2cResultCallback(req, res, jest.fn());

    expect(Payout.findOneAndUpdate).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('keeps timeouts pending instead of treating them as failed or successful', async () => {
    const payout = {
      _id: 'payout-id',
      reference: 'AFYP-TEST-3',
      facilityId: 'facility-id',
      campaign: 'campaign-id',
      amountKes: 1250,
      status: 'pending',
      providerConversationId: 'conversation-3',
      providerOriginatorConversationId: 'originator-3',
    };
    mpesaService.secureTokenEquals.mockReturnValue(true);
    Payout.findOne.mockResolvedValue(payout);
    payoutService.createFinancialAuditLog.mockResolvedValue(undefined);
    const req = {
      query: { token: 'test-callback-token' },
      body: {
        Result: {
          ConversationID: 'conversation-3',
          OriginatorConversationID: 'originator-3',
        },
      },
    };
    const res = createResponse();

    await mpesaB2cTimeoutCallback(req, res, jest.fn());

    expect(Payout.updateOne).toHaveBeenCalledWith(
      { _id: 'payout-id', status: 'pending' },
      expect.objectContaining({ $set: expect.objectContaining({ lastCallbackAt: expect.any(Date) }) })
    );
    expect(Payout.findOneAndUpdate).not.toHaveBeenCalled();
    expect(payoutService.createFinancialAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      action: 'payout_provider_timeout',
      status: 'pending',
    }));
  });
});
