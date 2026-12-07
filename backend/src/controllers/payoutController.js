const mongoose = require('mongoose');
const Patient = require('../models/Patient');
const Facility = require('../models/Facility');
const FundraisingCampaign = require('../models/FundraisingCampaign');
const Donation = require('../models/Donation');
const Payout = require('../models/Payout');
const PayoutRecipient = require('../models/PayoutRecipient');
const FinancialAuditLog = require('../models/FinancialAuditLog');
const mpesaService = require('../services/mpesaService');
const {
  createPayoutReference,
  getCampaignFinancialSummaries,
  acquireCampaignPayoutLock,
  releaseCampaignPayoutLock,
  createFinancialAuditLog,
} = require('../services/payoutService');
const { notifyFacilityRoles, notifyUser } = require('../services/notificationService');
const { NOTIFICATION_TYPES, ROLES } = require('../config/config');
const logger = require('../utils/logger');

const isValidObjectId = (value) => mongoose.isValidObjectId(value);
const toId = (value) => value?.toString();
const safePayout = (payout) => ({
  _id: payout._id,
  reference: payout.reference,
  campaign: payout.campaign,
  facilityId: payout.facilityId,
  recipientType: payout.recipientType,
  recipientId: payout.recipientId,
  recipientName: payout.recipientName,
  recipientPhoneLast4: payout.recipientPhoneLast4,
  amountKes: payout.amountKes,
  currency: payout.currency,
  status: payout.status,
  providerConversationId: payout.providerConversationId,
  providerOriginatorConversationId: payout.providerOriginatorConversationId,
  providerTransactionId: payout.providerTransactionId,
  providerResultCode: payout.providerResultCode,
  providerSubmissionStartedAt: payout.providerSubmissionStartedAt,
  providerAcceptedAt: payout.providerAcceptedAt,
  confirmedAt: payout.confirmedAt,
  failureReason: payout.failureReason,
  createdAt: payout.createdAt,
  updatedAt: payout.updatedAt,
});

const samePayoutRequest = (payout, request, phoneHash) => (
  toId(payout.campaign) === String(request.campaignId) &&
  payout.recipientType === request.recipientType &&
  toId(payout.recipientId) === String(request.recipientId) &&
  payout.amountKes === request.amountKes &&
  mpesaService.secureHashEquals(payout.recipientPhoneHash, phoneHash)
);

const respondWithExistingPayout = (res, payout, request, phoneHash) => {
  if (!samePayoutRequest(payout, request, phoneHash)) {
    return res.status(409).json({
      success: false,
      message: 'This Idempotency-Key was already used for a different payout request.',
    });
  }
  return res.status(200).json({
    success: true,
    message: 'This payout request already exists; it was not submitted again.',
    payout: safePayout(payout),
  });
};

const getAdminPayouts = async (req, res, next) => {
  try {
    let payoutsEnabled = true;
    let payoutConfigurationMessage = '';
    try {
      mpesaService.getB2cConfig();
    } catch (configError) {
      if (configError.statusCode !== 503) throw configError;
      payoutsEnabled = false;
      payoutConfigurationMessage = configError.message;
    }

    const filter = {
      ...req.facilityFilter,
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
      'consent.confirmed': true,
    };
    if (req.query.campaignId) {
      if (!isValidObjectId(req.query.campaignId)) {
        return res.status(400).json({ success: false, message: 'A valid campaign ID is required.' });
      }
      filter._id = req.query.campaignId;
    }

    const campaigns = await FundraisingCampaign.find(filter)
      .populate('patient', 'fullName isActive')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    const campaignIds = campaigns.map((campaign) => campaign._id);
    const summaries = await getCampaignFinancialSummaries(campaignIds);
    const payouts = campaignIds.length
      ? await Payout.find({ campaign: { $in: campaignIds }, ...req.facilityFilter })
        .populate('campaign', 'title')
        .populate('requestedBy', 'fullName email')
        .populate('authorizedBy', 'fullName email')
        .sort({ createdAt: -1 })
        .limit(500)
        .lean()
      : [];

    res.json({
      success: true,
      campaigns: campaigns.map((campaign) => ({
        _id: campaign._id,
        title: campaign.title,
        patient: campaign.patient,
        facilityId: campaign.facilityId,
        status: campaign.status,
        financials: summaries.get(campaign._id.toString()) || {
          raisedAmountKes: 0,
          pendingPayoutAmountKes: 0,
          paidOutAmountKes: 0,
          availableAmountKes: 0,
        },
      })),
      payouts,
      payoutsEnabled,
      payoutConfigurationMessage,
    });
  } catch (error) {
    next(error);
  }
};

const getPayoutRecipients = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.query.campaignId)) {
      return res.status(400).json({ success: false, message: 'A valid campaign ID is required.' });
    }
    const campaign = await FundraisingCampaign.findOne({
      _id: req.query.campaignId,
      ...req.facilityFilter,
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
      'consent.confirmed': true,
    }).select('patient facilityId');
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Verified campaign not found.' });
    }

    const recipients = await PayoutRecipient.find({
      facilityId: campaign.facilityId,
      isVerified: true,
      $or: [
        { recipientType: 'patient', recipientId: campaign.patient },
        { recipientType: 'facility', recipientId: campaign.facilityId },
      ],
    })
      .select('recipientType recipientId recipientName phoneLast4 verifiedBy verifiedAt')
      .populate('verifiedBy', 'fullName')
      .sort({ recipientType: 1 })
      .lean();
    res.json({ success: true, recipients });
  } catch (error) {
    next(error);
  }
};

const verifyPayoutRecipient = async (req, res, next) => {
  try {
    const {
      campaignId,
      recipientType,
      recipientId,
      phoneNumber,
      verificationNotes,
      confirmRecipient,
    } = req.body || {};
    if (!isValidObjectId(campaignId) || !isValidObjectId(recipientId)) {
      return res.status(400).json({ success: false, message: 'Valid campaign and recipient IDs are required.' });
    }
    if (!['patient', 'facility'].includes(recipientType)) {
      return res.status(400).json({ success: false, message: 'Choose a patient or facility as the payout recipient.' });
    }
    if (confirmRecipient !== true) {
      return res.status(400).json({ success: false, message: 'Confirm that the recipient identity and M-Pesa number were independently verified.' });
    }
    if (typeof verificationNotes !== 'string' || verificationNotes.trim().length < 10 || verificationNotes.length > 500) {
      return res.status(400).json({ success: false, message: 'Enter 10 to 500 characters describing how the recipient and M-Pesa number were verified.' });
    }
    const phone = mpesaService.normalizeKenyanPhone(phoneNumber);
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Enter a valid Kenyan M-Pesa number.' });
    }

    const campaign = await FundraisingCampaign.findOne({
      _id: campaignId,
      ...req.facilityFilter,
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
      'consent.confirmed': true,
    }).select('patient facilityId title');
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'Verified campaign not found in your authorized facility.' });
    }

    let recipientName;
    if (recipientType === 'patient') {
      if (toId(campaign.patient) !== String(recipientId)) {
        return res.status(400).json({ success: false, message: 'The patient recipient must be the verified patient for this campaign.' });
      }
      const patient = await Patient.findOne({
        _id: recipientId,
        facilityId: campaign.facilityId,
        isActive: true,
      }).select('fullName');
      if (!patient) {
        return res.status(404).json({ success: false, message: 'The patient must be active to receive a payout.' });
      }
      recipientName = patient.fullName;
    } else {
      if (toId(campaign.facilityId) !== String(recipientId)) {
        return res.status(400).json({ success: false, message: 'The facility recipient must be the campaign facility.' });
      }
      const facility = await Facility.findOne({
        _id: recipientId,
        status: 'active',
      }).select('name');
      if (!facility) {
        return res.status(404).json({ success: false, message: 'The recipient facility is not active.' });
      }
      recipientName = facility.name;
    }

    const phoneHash = mpesaService.hashKenyanPhone(phone);
    const verifiedAt = new Date();
    const recipient = await PayoutRecipient.findOneAndUpdate(
      { recipientType, recipientId },
      {
        $set: {
          facilityId: campaign.facilityId,
          recipientName,
          phoneHash,
          phoneLast4: phone.slice(-4),
          verificationNotes: verificationNotes.trim(),
          isVerified: true,
          verifiedBy: req.user._id,
          verifiedAt,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).select('recipientType recipientId recipientName phoneLast4 verifiedAt');

    try {
      await createFinancialAuditLog({
        facilityId: campaign.facilityId,
        actor: req.user._id,
        source: 'admin',
        action: 'payout_recipient_verified',
        entityType: 'payout_recipient',
        entityId: recipient._id,
        campaignId: campaign._id,
        recipientType,
        recipientId,
        recipientPhoneLast4: phone.slice(-4),
      });
    } catch (auditError) {
      try {
        await PayoutRecipient.updateOne(
          { _id: recipient._id, verifiedBy: req.user._id, verifiedAt },
          { $set: { isVerified: false } }
        );
      } catch (rollbackError) {
        logger.error(`Recipient ${recipient._id} could not be marked unverified after a financial audit write failed: ${rollbackError.message}`);
      }
      throw auditError;
    }
    res.status(201).json({
      success: true,
      message: 'Recipient verification was recorded. No payment has been sent.',
      recipient,
    });
  } catch (error) {
    next(error);
  }
};

const createPayout = async (req, res, next) => {
  const {
    campaignId,
    recipientType,
    recipientId,
    amountKes,
    phoneNumber,
    confirmed,
  } = req.body || {};
  const idempotencyKey = req.get('Idempotency-Key');
  let payout;
  let lockToken;
  let phoneHash;
  let normalizedPhone;

  try {
    if (!/^[A-Za-z0-9._:-]{16,100}$/.test(idempotencyKey || '')) {
      return res.status(400).json({ success: false, message: 'A valid Idempotency-Key header is required.' });
    }
    if (!isValidObjectId(campaignId) || !isValidObjectId(recipientId)) {
      return res.status(400).json({ success: false, message: 'Valid campaign and recipient IDs are required.' });
    }
    if (!['patient', 'facility'].includes(recipientType)) {
      return res.status(400).json({ success: false, message: 'Choose a verified patient or facility recipient.' });
    }
    if (!Number.isInteger(amountKes) || amountKes < 1 || amountKes > 150000) {
      return res.status(400).json({ success: false, message: 'Payout amount must be a whole KES amount between 1 and 150,000.' });
    }
    if (confirmed !== true) {
      return res.status(400).json({ success: false, message: 'Explicit administrator authorization and payout confirmation are required.' });
    }
    normalizedPhone = mpesaService.normalizeKenyanPhone(phoneNumber);
    if (!normalizedPhone) {
      return res.status(400).json({ success: false, message: 'Re-enter the verified Kenyan M-Pesa number.' });
    }
    phoneHash = mpesaService.hashKenyanPhone(normalizedPhone);

    const request = { campaignId, recipientType, recipientId, amountKes };
    const existing = await Payout.findOne({
      requestedBy: req.user._id,
      idempotencyKey,
    }).select('+recipientPhoneHash');
    if (existing) return respondWithExistingPayout(res, existing, request, phoneHash);

    mpesaService.getB2cConfig();
    const campaign = await FundraisingCampaign.findOne({
      _id: campaignId,
      ...req.facilityFilter,
      patientVerificationStatus: 'verified',
      requestVerificationStatus: 'verified',
      'consent.confirmed': true,
    }).select('facilityId patient title');
    if (!campaign) {
      return res.status(404).json({ success: false, message: 'A verified campaign in your authorized facility is required for payout.' });
    }

    const recipient = await PayoutRecipient.findOne({
      recipientType,
      recipientId,
      facilityId: campaign.facilityId,
      isVerified: true,
    }).select('+phoneHash recipientType recipientId facilityId recipientName phoneLast4');
    if (
      !recipient ||
      (recipientType === 'patient' && toId(campaign.patient) !== String(recipientId)) ||
      (recipientType === 'facility' && toId(campaign.facilityId) !== String(recipientId)) ||
      !mpesaService.secureHashEquals(recipient.phoneHash, phoneHash)
    ) {
      return res.status(403).json({ success: false, message: 'The selected recipient or M-Pesa number is not verified for this campaign.' });
    }
    if (recipientType === 'patient') {
      const activePatient = await Patient.exists({
        _id: recipientId,
        facilityId: campaign.facilityId,
        isActive: true,
      });
      if (!activePatient) {
        return res.status(404).json({ success: false, message: 'The patient recipient is not active.' });
      }
    } else {
      const activeFacility = await Facility.exists({
        _id: recipientId,
        status: 'active',
      });
      if (!activeFacility) {
        return res.status(404).json({ success: false, message: 'The facility recipient is not active.' });
      }
    }

    lockToken = await acquireCampaignPayoutLock(campaign._id, req.facilityFilter);
    if (!lockToken) {
      return res.status(409).json({ success: false, message: 'Another payout is being prepared for this campaign. Refresh and try again.' });
    }

    try {
      const duplicate = await Payout.findOne({
        requestedBy: req.user._id,
        idempotencyKey,
      }).select('+recipientPhoneHash');
      if (duplicate) return respondWithExistingPayout(res, duplicate, request, phoneHash);

      const summary = await getCampaignFinancialSummaries([campaign._id]);
      const availableAmountKes = summary.get(campaign._id.toString())?.availableAmountKes || 0;
      if (amountKes > availableAmountKes) {
        return res.status(409).json({
          success: false,
          message: `Insufficient available fundraising balance. Available: KES ${availableAmountKes.toLocaleString('en-KE')}.`,
          availableAmountKes,
        });
      }

      payout = await Payout.create({
        reference: createPayoutReference(),
        idempotencyKey,
        requestedBy: req.user._id,
        authorizedBy: req.user._id,
        campaign: campaign._id,
        facilityId: campaign.facilityId,
        recipientType,
        recipientId,
        recipientName: recipient.recipientName,
        recipientPhoneHash: phoneHash,
        recipientPhoneLast4: normalizedPhone.slice(-4),
        amountKes,
        status: 'pending',
        providerSubmissionStartedAt: new Date(),
      });

      try {
        await createFinancialAuditLog({
          facilityId: campaign.facilityId,
          actor: req.user._id,
          source: 'admin',
          action: 'payout_requested',
          entityType: 'payout',
          entityId: payout._id,
          reference: payout.reference,
          campaignId: campaign._id,
          recipientType,
          recipientId,
          recipientPhoneLast4: payout.recipientPhoneLast4,
          amountKes,
          status: 'pending',
        });
      } catch (auditError) {
        await Payout.updateOne(
          { _id: payout._id, status: 'pending' },
          {
            $set: {
              status: 'failed',
              failureReason: 'Payout was not sent because its required audit record could not be saved.',
            },
          }
        );
        throw auditError;
      }
    } finally {
      await releaseCampaignPayoutLock(campaign._id, lockToken);
      lockToken = null;
    }

    let providerResult;
    try {
      providerResult = await mpesaService.initiateB2cPayout({
        amountKes,
        phoneNumber: normalizedPhone,
        reference: payout.reference,
      });
    } catch (error) {
      if (error.definitive) {
        payout = await Payout.findOneAndUpdate(
          { _id: payout._id, status: 'pending' },
          {
            $set: {
              status: 'failed',
              providerResultCode: 'rejected',
              failureReason: 'Safaricom rejected the payout request. Check the Daraja portal before retrying.',
            },
          },
          { new: true }
        );
        await createFinancialAuditLog({
          facilityId: payout.facilityId,
          actor: req.user._id,
          source: 'admin',
          action: 'payout_submission_failed',
          entityType: 'payout',
          entityId: payout._id,
          reference: payout.reference,
          campaignId: payout.campaign,
          recipientType,
          recipientId,
          recipientPhoneLast4: payout.recipientPhoneLast4,
          amountKes,
          status: 'failed',
        });
        return res.status(502).json({
          success: false,
          message: 'Safaricom rejected this payout request. No successful payout was recorded.',
          payout: safePayout(payout),
        });
      }
      logger.error(`Safaricom B2C request outcome is uncertain for payout ${payout.reference}; it remains pending and must not be retried.`);
      return res.status(202).json({
        success: true,
        message: 'Safaricom did not return a definitive response. The payout remains pending and reserved; reconcile it in the Daraja portal before attempting anything else.',
        payout: safePayout(payout),
      });
    }

    const acceptedPayout = await Payout.findOneAndUpdate(
      { _id: payout._id, status: 'pending' },
      {
        $set: {
          providerConversationId: providerResult.conversationId,
          providerOriginatorConversationId: providerResult.originatorConversationId,
          providerAcceptedAt: new Date(),
        },
      },
      { new: true }
    );
    if (acceptedPayout) payout = acceptedPayout;
    else payout = await Payout.findById(payout._id);

    await createFinancialAuditLog({
      facilityId: payout.facilityId,
      actor: req.user._id,
      source: 'admin',
      action: 'payout_submission_accepted',
      entityType: 'payout',
      entityId: payout._id,
      reference: payout.reference,
      campaignId: payout.campaign,
      recipientType,
      recipientId,
      recipientPhoneLast4: payout.recipientPhoneLast4,
      amountKes,
      status: payout.status,
    });

    res.status(202).json({
      success: true,
      message: 'Safaricom accepted the B2C request. The payout remains pending until its provider result callback confirms the transfer.',
      payout: safePayout(payout),
    });
  } catch (error) {
    if (lockToken) {
      try {
        await releaseCampaignPayoutLock(campaignId, lockToken);
      } catch (releaseError) {
        logger.error(`Could not release payout preparation lock for campaign ${campaignId}: ${releaseError.message}`);
      }
    }
    if (error.code === 11000) {
      try {
        const duplicate = await Payout.findOne({
          requestedBy: req.user._id,
          idempotencyKey,
        }).select('+recipientPhoneHash');
        if (duplicate && phoneHash) {
          return respondWithExistingPayout(res, duplicate, {
            campaignId,
            recipientType,
            recipientId,
            amountKes,
          }, phoneHash);
        }
        const pendingForRecipient = await Payout.findOne({
          campaign: campaignId,
          recipientType,
          recipientId,
          status: 'pending',
        });
        if (pendingForRecipient) {
          return res.status(409).json({
            success: false,
            message: 'A payout to this recipient is already pending provider confirmation. Reconcile it before requesting another payout.',
            payout: safePayout(pendingForRecipient),
          });
        }
      } catch (lookupError) {
        return next(lookupError);
      }
    }
    next(error);
  }
};

const callbackParameters = (items = []) => Object.fromEntries(
  items.map((item) => [item.Key, item.Value])
);

const findCallbackPayout = async (result) => {
  const alternatives = [];
  if (result.OriginatorConversationID) {
    alternatives.push({ providerOriginatorConversationId: result.OriginatorConversationID });
  }
  if (result.ConversationID) {
    alternatives.push({ providerConversationId: result.ConversationID });
  }
  if (!alternatives.length) return null;
  return Payout.findOne({ $or: alternatives });
};

const notifyPayoutStatus = async (payout, status) => {
  const message = status === 'successful'
    ? `Safaricom confirmed payout ${payout.reference} for KES ${payout.amountKes.toLocaleString('en-KE')}.`
    : `Safaricom reported that payout ${payout.reference} was not completed.`;
  try {
    await Promise.all([
      notifyUser({
        facilityId: payout.facilityId,
        recipientId: payout.requestedBy,
        message,
        type: status === 'successful' ? NOTIFICATION_TYPES.PAYMENT_SUCCESS : NOTIFICATION_TYPES.PAYMENT_FAILED,
        relatedId: payout._id,
        relatedModel: 'Payout',
      }),
      notifyFacilityRoles({
        facilityId: payout.facilityId,
        roles: [ROLES.FACILITY_ADMIN],
        message,
        type: status === 'successful' ? NOTIFICATION_TYPES.PAYMENT_SUCCESS : NOTIFICATION_TYPES.PAYMENT_FAILED,
        relatedId: payout._id,
        relatedModel: 'Payout',
      }),
    ]);
  } catch (error) {
    logger.error(`Payout ${payout.reference} was recorded as ${status}, but an administrator notification could not be saved: ${error.message}`);
  }
};

const mpesaB2cResultCallback = async (req, res, next) => {
  try {
    if (!mpesaService.secureTokenEquals(req.query.token, process.env.DARAJA_B2C_CALLBACK_TOKEN)) {
      return res.status(401).json({ ResultCode: 1, ResultDesc: 'Unauthorized callback.' });
    }
    const result = req.body?.Result;
    if (!result || (!result.OriginatorConversationID && !result.ConversationID)) {
      return res.status(400).json({ ResultCode: 1, ResultDesc: 'Invalid callback.' });
    }

    const payout = await findCallbackPayout(result);
    if (!payout) {
      logger.warn('Received M-Pesa B2C callback for an unknown payout.');
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }
    if (
      (result.OriginatorConversationID &&
        payout.providerOriginatorConversationId &&
        payout.providerOriginatorConversationId !== result.OriginatorConversationID) ||
      (payout.providerConversationId &&
        result.ConversationID &&
        payout.providerConversationId !== result.ConversationID)
    ) {
      logger.warn(`M-Pesa B2C conversation mismatch for payout ${payout.reference}.`);
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }
    if (payout.status !== 'pending') {
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }

    const resultCode = Number(result.ResultCode);
    if (!Number.isInteger(resultCode)) {
      logger.warn(`M-Pesa B2C callback had no valid result code for payout ${payout.reference}; payout remains pending.`);
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }
    if (resultCode !== 0) {
      const failedPayout = await Payout.findOneAndUpdate(
        { _id: payout._id, status: 'pending' },
        {
          $set: {
            status: 'failed',
            providerResultCode: String(result.ResultCode),
            failureReason: 'Safaricom reported that the payout was not completed.',
            lastCallbackAt: new Date(),
          },
        },
        { new: true }
      );
      if (failedPayout) {
        await createFinancialAuditLog({
          facilityId: payout.facilityId,
          actor: null,
          source: 'provider',
          action: 'payout_provider_failed',
          entityType: 'payout',
          entityId: payout._id,
          reference: payout.reference,
          campaignId: payout.campaign,
          recipientType: payout.recipientType,
          recipientId: payout.recipientId,
          recipientPhoneLast4: payout.recipientPhoneLast4,
          amountKes: payout.amountKes,
          status: 'failed',
        });
        await notifyPayoutStatus(failedPayout, 'failed');
      }
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }

    const parameters = callbackParameters(result.ResultParameters?.ResultParameter);
    const amountKes = Number(parameters.TransactionAmount);
    const providerTransactionId = String(
      parameters.TransactionReceipt || parameters.ReceiptNo || ''
    ).trim();
    if (amountKes !== payout.amountKes || !providerTransactionId) {
      logger.warn(`M-Pesa B2C result did not include matching amount and receipt for payout ${payout.reference}; payout remains pending.`);
      return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
    }

    const successfulPayout = await Payout.findOneAndUpdate(
      { _id: payout._id, status: 'pending' },
      {
        $set: {
          status: 'successful',
          providerTransactionId,
          providerResultCode: '0',
          lastCallbackAt: new Date(),
          confirmedAt: new Date(),
          failureReason: '',
        },
      },
      { new: true }
    );
    if (successfulPayout) {
      await createFinancialAuditLog({
        facilityId: payout.facilityId,
        actor: null,
        source: 'provider',
        action: 'payout_provider_confirmed',
        entityType: 'payout',
        entityId: payout._id,
        reference: payout.reference,
        campaignId: payout.campaign,
        recipientType: payout.recipientType,
        recipientId: payout.recipientId,
        recipientPhoneLast4: payout.recipientPhoneLast4,
        amountKes: payout.amountKes,
        status: 'successful',
        providerTransactionId,
      });
      await notifyPayoutStatus(successfulPayout, 'successful');
    }
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
  } catch (error) {
    next(error);
  }
};

const mpesaB2cTimeoutCallback = async (req, res, next) => {
  try {
    if (!mpesaService.secureTokenEquals(req.query.token, process.env.DARAJA_B2C_CALLBACK_TOKEN)) {
      return res.status(401).json({ ResultCode: 1, ResultDesc: 'Unauthorized callback.' });
    }
    const result = req.body?.Result;
    if (!result || (!result.OriginatorConversationID && !result.ConversationID)) {
      return res.status(400).json({ ResultCode: 1, ResultDesc: 'Invalid callback.' });
    }
    const payout = await findCallbackPayout(result);
    if (payout && payout.status === 'pending') {
      await Payout.updateOne(
        { _id: payout._id, status: 'pending' },
        { $set: { lastCallbackAt: new Date() } }
      );
      await createFinancialAuditLog({
        facilityId: payout.facilityId,
        actor: null,
        source: 'provider',
        action: 'payout_provider_timeout',
        entityType: 'payout',
        entityId: payout._id,
        reference: payout.reference,
        campaignId: payout.campaign,
        recipientType: payout.recipientType,
        recipientId: payout.recipientId,
        recipientPhoneLast4: payout.recipientPhoneLast4,
        amountKes: payout.amountKes,
        status: 'pending',
      });
      logger.warn(`Safaricom B2C callback timed out for payout ${payout.reference}; it remains pending for reconciliation.`);
    }
    return res.status(200).json({ ResultCode: 0, ResultDesc: 'Callback acknowledged.' });
  } catch (error) {
    next(error);
  }
};

const getFinancialAudit = async (req, res, next) => {
  try {
    const logs = await FinancialAuditLog.find({ ...req.facilityFilter })
      .populate('actor', 'fullName email')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    res.json({ success: true, entries: logs });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAdminPayouts,
  getPayoutRecipients,
  verifyPayoutRecipient,
  createPayout,
  mpesaB2cResultCallback,
  mpesaB2cTimeoutCallback,
  getFinancialAudit,
};
