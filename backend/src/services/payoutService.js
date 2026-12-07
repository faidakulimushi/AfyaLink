const crypto = require('crypto');
const Donation = require('../models/Donation');
const Payout = require('../models/Payout');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const FinancialAuditLog = require('../models/FinancialAuditLog');

const createPayoutReference = () => (
  `AFYP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
);

const getCampaignFinancialSummaries = async (campaignIds) => {
  if (!campaignIds.length) return new Map();
  const [donationTotals, payoutTotals] = await Promise.all([
    Donation.aggregate([
      { $match: { campaign: { $in: campaignIds }, status: 'successful' } },
      { $group: { _id: '$campaign', amountKes: { $sum: '$amountKes' } } },
    ]),
    Payout.aggregate([
      {
        $match: {
          campaign: { $in: campaignIds },
          status: { $in: ['pending', 'successful'] },
        },
      },
      {
        $group: {
          _id: { campaign: '$campaign', status: '$status' },
          amountKes: { $sum: '$amountKes' },
          payoutCount: { $sum: 1 },
        },
      },
    ]),
  ]);
  const summaries = new Map(campaignIds.map((id) => [
    id.toString(),
    { raisedAmountKes: 0, pendingPayoutAmountKes: 0, paidOutAmountKes: 0, availableAmountKes: 0 },
  ]));
  for (const donation of donationTotals) {
    const summary = summaries.get(donation._id.toString());
    if (summary) summary.raisedAmountKes = donation.amountKes;
  }
  for (const payout of payoutTotals) {
    const summary = summaries.get(payout._id.campaign.toString());
    if (!summary) continue;
    if (payout._id.status === 'pending') summary.pendingPayoutAmountKes = payout.amountKes;
    if (payout._id.status === 'successful') summary.paidOutAmountKes = payout.amountKes;
  }
  for (const summary of summaries.values()) {
    summary.availableAmountKes = Math.max(
      summary.raisedAmountKes - summary.pendingPayoutAmountKes - summary.paidOutAmountKes,
      0
    );
  }
  return summaries;
};

const acquireCampaignPayoutLock = async (campaignId, facilityFilter = {}) => {
  const now = new Date();
  const token = crypto.randomBytes(24).toString('hex');
  const locked = await FundraisingCampaign.findOneAndUpdate(
    {
      _id: campaignId,
      ...facilityFilter,
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
      'consent.confirmed': true,
      $or: [
        { payoutLockExpiresAt: null },
        { payoutLockExpiresAt: { $exists: false } },
        { payoutLockExpiresAt: { $lte: now } },
      ],
    },
    {
      $set: {
        payoutLockToken: token,
        payoutLockExpiresAt: new Date(now.getTime() + 120000),
      },
    },
    { new: true }
  ).select('_id');
  return locked ? token : null;
};

const releaseCampaignPayoutLock = async (campaignId, token) => {
  await FundraisingCampaign.updateOne(
    { _id: campaignId, payoutLockToken: token },
    { $set: { payoutLockToken: null, payoutLockExpiresAt: null } }
  );
};

const createFinancialAuditLog = async (entry) => FinancialAuditLog.create(entry);

module.exports = {
  createPayoutReference,
  getCampaignFinancialSummaries,
  acquireCampaignPayoutLock,
  releaseCampaignPayoutLock,
  createFinancialAuditLog,
};
