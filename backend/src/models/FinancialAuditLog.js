const mongoose = require('mongoose');

const financialAuditLogSchema = new mongoose.Schema(
  {
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: true,
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    source: {
      type: String,
      enum: ['admin', 'provider'],
      required: true,
    },
    action: {
      type: String,
      enum: [
        'payout_recipient_verified',
        'payout_requested',
        'payout_submission_accepted',
        'payout_submission_failed',
        'payout_provider_confirmed',
        'payout_provider_failed',
        'payout_provider_timeout',
      ],
      required: true,
    },
    entityType: {
      type: String,
      enum: ['payout', 'payout_recipient'],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    reference: {
      type: String,
      trim: true,
      maxlength: 80,
      default: '',
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FundraisingCampaign',
      default: null,
    },
    recipientType: {
      type: String,
      enum: ['patient', 'facility'],
      default: null,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    recipientPhoneLast4: {
      type: String,
      match: /^\d{4}$/,
      default: null,
    },
    amountKes: {
      type: Number,
      min: 0,
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'successful', 'failed'],
      default: null,
    },
    providerTransactionId: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
  },
  { timestamps: true }
);

financialAuditLogSchema.index({ facilityId: 1, createdAt: -1 });
financialAuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });

module.exports = mongoose.model('FinancialAuditLog', financialAuditLogSchema);
