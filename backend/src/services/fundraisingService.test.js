jest.mock('../models/Donation');
jest.mock('../models/FundraisingCampaign');
jest.mock('../models/User');
jest.mock('./notificationService', () => ({
  notifyFacilityRoles: jest.fn().mockResolvedValue(undefined),
  notifyUser: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./emailService', () => ({
  sendDonationConfirmationEmail: jest.fn().mockResolvedValue(undefined),
}));

const Donation = require('../models/Donation');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const User = require('../models/User');
const { sendDonationConfirmationEmail } = require('./emailService');
const { notifyFacilityRoles, notifyUser } = require('./notificationService');
const mpesaService = require('./mpesaService');
const {
  getRaisedAmounts,
  toPublicCampaign,
  settleDonation,
  failDonation,
} = require('./fundraisingService');

describe('fundraising service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('normalizes accepted Kenyan M-Pesa numbers and rejects invalid numbers', () => {
    expect(mpesaService.normalizeKenyanPhone('0712 345 678')).toBe('254712345678');
    expect(mpesaService.normalizeKenyanPhone('+254 712 345 678')).toBe('254712345678');
    expect(mpesaService.normalizeKenyanPhone('12345')).toBeNull();
  });

  it('does not expose patient identity or medical details without scoped consent', () => {
    const campaign = {
      _id: { toString: () => 'campaign-id' },
      title: 'Care support',
      medicalCondition: 'Private condition',
      story: 'Private story',
      goalAmountKes: 10000,
      consent: { campaignTitle: false, patientName: false, medicalCondition: false, story: false },
      patient: { fullName: 'Private Patient' },
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
    };

    const result = toPublicCampaign(campaign, { amountKes: 2500, donationCount: 2 });

    expect(result.patientName).toBe('A patient');
    expect(result.title).toBe('Medical support campaign');
    expect(result.medicalCondition).toBe('');
    expect(result.story).toBe('');
    expect(result.remainingAmountKes).toBe(7500);
    expect(result.progressPercent).toBe(25);
  });

  it('settles a donation only once and sends confirmation only after the first transition', async () => {
    const donation = {
      _id: 'donation-id',
      reference: 'AFY-TEST-1',
      method: 'stripe',
      amountKes: 500,
      campaign: 'campaign-id',
      donor: 'donor-id',
    };
    const updatedDonation = { ...donation, status: 'successful' };
    Donation.findOneAndUpdate
      .mockResolvedValueOnce(updatedDonation)
      .mockResolvedValueOnce(null);
    FundraisingCampaign.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        title: 'Care support',
        facilityId: 'facility-id',
      }),
    });
    User.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({ email: 'donor@example.com' }),
    });

    const first = await settleDonation({
      donation,
      method: 'stripe',
      amountKes: 500,
      providerTransactionId: 'cs_test_123',
    });
    const duplicate = await settleDonation({
      donation,
      method: 'stripe',
      amountKes: 500,
      providerTransactionId: 'cs_test_123',
    });

    expect(first.settled).toBe(true);
    expect(duplicate.alreadyProcessed).toBe(true);
    expect(Donation.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(Donation.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'pending', amountKes: 500 }),
      expect.any(Object),
      { new: true }
    );
    expect(sendDonationConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(notifyUser).toHaveBeenCalledTimes(1);
    expect(notifyUser).toHaveBeenCalledWith(expect.objectContaining({
      recipientId: donation.donor,
      type: 'payment_success',
      relatedModel: 'Donation',
    }));
    expect(notifyFacilityRoles).toHaveBeenCalledWith(expect.objectContaining({
      facilityId: 'facility-id',
      roles: ['facility_admin'],
      type: 'donation',
    }));
  });

  it('notifies the donor only when a pending payment transitions to failed', async () => {
    const donation = {
      _id: 'donation-id',
      campaign: 'campaign-id',
      donor: 'donor-id',
      method: 'mpesa',
    };
    Donation.findOneAndUpdate.mockResolvedValueOnce({
      ...donation,
      status: 'failed',
    });
    FundraisingCampaign.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({ facilityId: 'facility-id' }),
    });

    await expect(failDonation({
      donation,
      method: 'mpesa',
      reason: 'Payment declined.',
    })).resolves.toBe(true);

    expect(notifyUser).toHaveBeenCalledWith(expect.objectContaining({
      recipientId: donation.donor,
      type: 'payment_failed',
      relatedModel: 'Donation',
    }));
    expect(notifyFacilityRoles).toHaveBeenCalledWith(expect.objectContaining({
      roles: ['facility_admin'],
      type: 'payment_failed',
    }));
  });

  it('calculates successful donation totals per campaign', async () => {
    Donation.aggregate.mockResolvedValue([
      { _id: { toString: () => 'campaign-id' }, amountKes: 800, donationCount: 3 },
    ]);

    const result = await getRaisedAmounts(['campaign-id']);

    expect(result.get('campaign-id')).toEqual({ amountKes: 800, donationCount: 3 });
  });
});
