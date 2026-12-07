const crypto = require('crypto');
const Donation = require('../models/Donation');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const User = require('../models/User');
const { sendDonationConfirmationEmail } = require('./emailService');
const { notifyFacilityRoles, notifyUser } = require('./notificationService');
const { NOTIFICATION_TYPES, ROLES } = require('../config/config');

const createTransactionReference = () => (
  `AFY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
);

const getRaisedAmounts = async (campaignIds) => {
  if (!campaignIds.length) return new Map();
  const summaries = await Donation.aggregate([
    { $match: { campaign: { $in: campaignIds }, status: 'successful' } },
    {
      $group: {
        _id: '$campaign',
        amountKes: { $sum: '$amountKes' },
        donationCount: { $sum: 1 },
      },
    },
  ]);
  return new Map(summaries.map((summary) => [
    summary._id.toString(),
    { amountKes: summary.amountKes, donationCount: summary.donationCount },
  ]));
};

const toPublicCampaign = (campaign, summary = {}) => {
  const raisedAmountKes = summary.amountKes || 0;
  const goalAmountKes = campaign.goalAmountKes;
  const consent = campaign.consent || {};
  const patient = campaign.patient || {};
  return {
    id: campaign._id.toString(),
    title: consent.campaignTitle ? campaign.title : 'Medical support campaign',
    patientName: consent.patientName ? patient.fullName : 'A patient',
    medicalCondition: consent.medicalCondition ? campaign.medicalCondition : '',
    story: consent.story ? campaign.story : '',
    goalAmountKes,
    raisedAmountKes,
    remainingAmountKes: Math.max(goalAmountKes - raisedAmountKes, 0),
    progressPercent: goalAmountKes
      ? Math.min(Math.round((raisedAmountKes / goalAmountKes) * 100), 100)
      : 0,
    donationCount: summary.donationCount || 0,
    verified: campaign.patientVerificationStatus === 'verified' &&
      campaign.requestVerificationStatus === 'verified',
    createdAt: campaign.createdAt,
  };
};

const settleDonation = async ({
  donation,
  method,
  amountKes,
  providerTransactionId,
  providerReceipt = null,
}) => {
  if (!donation || donation.method !== method || donation.amountKes !== amountKes) {
    return { settled: false, reason: 'Donation details did not match the provider confirmation.' };
  }
  const updated = await Donation.findOneAndUpdate(
    { _id: donation._id, method, status: 'pending', amountKes },
    {
      $set: {
        status: 'successful',
        providerTransactionId,
        providerReceipt,
        confirmedAt: new Date(),
        failureReason: '',
      },
    },
    { new: true }
  );
  if (!updated) {
    return { settled: false, alreadyProcessed: true };
  }

  const [campaign, donor] = await Promise.all([
    FundraisingCampaign.findById(updated.campaign).select('title consent facilityId'),
    User.findById(updated.donor).select('email'),
  ]);
  if (campaign && donor?.email) {
    await sendDonationConfirmationEmail({
      email: donor.email,
      campaignTitle: campaign.consent?.campaignTitle ? campaign.title : 'Medical support campaign',
      amountKes: updated.amountKes,
      reference: updated.reference,
      method: updated.method,
    });
  }
  if (campaign) {
    await Promise.all([
      notifyUser({
        facilityId: campaign.facilityId,
        recipientId: updated.donor,
        message: `Your KES ${updated.amountKes.toLocaleString('en-KE')} contribution was successful.`,
        type: NOTIFICATION_TYPES.PAYMENT_SUCCESS,
        relatedId: updated._id,
        relatedModel: 'Donation',
      }),
      notifyFacilityRoles({
        facilityId: campaign.facilityId,
        roles: [ROLES.FACILITY_ADMIN],
        message: 'A medical fundraising donation was confirmed.',
        type: NOTIFICATION_TYPES.DONATION,
        relatedId: campaign._id,
        relatedModel: 'FundraisingCampaign',
      }),
    ]);
  }
  return { settled: true, donation: updated };
};

const failDonation = async ({ donation, method, reason, resultCode }) => {
  if (!donation || donation.method !== method) return false;
  const updated = await Donation.findOneAndUpdate(
    { _id: donation._id, method, status: 'pending' },
    {
      $set: {
        status: 'failed',
        failureReason: String(reason || 'Payment was not completed.').slice(0, 500),
        providerResultCode: resultCode == null ? null : String(resultCode),
      },
    },
    { new: true }
  );
  if (!updated) return false;

  const campaign = await FundraisingCampaign.findById(updated.campaign).select('facilityId');
  if (campaign) {
    await Promise.all([
      notifyUser({
        facilityId: campaign.facilityId,
        recipientId: updated.donor,
        message: 'Your payment could not be completed. You can review your contribution history for details.',
        type: NOTIFICATION_TYPES.PAYMENT_FAILED,
        relatedId: updated._id,
        relatedModel: 'Donation',
      }),
      notifyFacilityRoles({
        facilityId: campaign.facilityId,
        roles: [ROLES.FACILITY_ADMIN],
        message: 'A medical fundraising payment was not completed.',
        type: NOTIFICATION_TYPES.PAYMENT_FAILED,
        relatedId: campaign._id,
        relatedModel: 'FundraisingCampaign',
      }),
    ]);
  }
  return true;
};

module.exports = {
  createTransactionReference,
  getRaisedAmounts,
  toPublicCampaign,
  settleDonation,
  failDonation,
};
