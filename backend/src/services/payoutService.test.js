jest.mock('../models/Donation');
jest.mock('../models/Payout');
jest.mock('../models/FundraisingCampaign');
jest.mock('../models/FinancialAuditLog');

const Donation = require('../models/Donation');
const Payout = require('../models/Payout');
const { getCampaignFinancialSummaries } = require('./payoutService');

describe('payout financial summaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('subtracts pending and confirmed payouts from provider-confirmed donations', async () => {
    Donation.aggregate.mockResolvedValue([
      { _id: { toString: () => 'campaign-1' }, amountKes: 10000 },
    ]);
    Payout.aggregate.mockResolvedValue([
      { _id: { campaign: { toString: () => 'campaign-1' }, status: 'pending' }, amountKes: 2000 },
      { _id: { campaign: { toString: () => 'campaign-1' }, status: 'successful' }, amountKes: 3000 },
    ]);

    const summaries = await getCampaignFinancialSummaries(['campaign-1']);

    expect(summaries.get('campaign-1')).toEqual({
      raisedAmountKes: 10000,
      pendingPayoutAmountKes: 2000,
      paidOutAmountKes: 3000,
      availableAmountKes: 5000,
    });
    expect(Donation.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
      { $match: { campaign: { $in: ['campaign-1'] }, status: 'successful' } },
    ]));
    expect(Payout.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({
        $match: {
          campaign: { $in: ['campaign-1'] },
          status: { $in: ['pending', 'successful'] },
        },
      }),
    ]));
  });

  it('never reports a negative available balance', async () => {
    Donation.aggregate.mockResolvedValue([]);
    Payout.aggregate.mockResolvedValue([
      { _id: { campaign: { toString: () => 'campaign-2' }, status: 'pending' }, amountKes: 500 },
    ]);

    const summaries = await getCampaignFinancialSummaries(['campaign-2']);

    expect(summaries.get('campaign-2').availableAmountKes).toBe(0);
  });
});
