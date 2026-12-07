const mongoose = require('mongoose');

const payoutSchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    authorizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    campaign: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FundraisingCampaign',
      required: true,
      index: true,
    },
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: true,
      index: true,
    },
    recipientType: {
      type: String,
      enum: ['patient', 'facility'],
      required: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    recipientName: {
      type: String,
      required: true,
      maxlength: 120,
    },
    recipientPhoneHash: {
      type: String,
      required: true,
      select: false,
    },
    recipientPhoneLast4: {
      type: String,
      required: true,
      match: /^\d{4}$/,
    },
    amountKes: {
      type: Number,
      required: true,
      min: 1,
      max: 150000,
      validate: Number.isInteger,
    },
    currency: {
      type: String,
      enum: ['KES'],
      default: 'KES',
    },
    status: {
      type: String,
      enum: ['pending', 'successful', 'failed'],
      default: 'pending',
      index: true,
    },
    providerConversationId: {
      type: String,
      default: null,
    },
    providerOriginatorConversationId: {
      type: String,
      default: null,
    },
    providerTransactionId: {
      type: String,
      default: null,
    },
    providerResultCode: {
      type: String,
      default: null,
    },
    providerSubmissionStartedAt: {
      type: Date,
      default: null,
    },
    providerAcceptedAt: {
      type: Date,
      default: null,
    },
    lastCallbackAt: {
      type: Date,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    failureReason: {
      type: String,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

payoutSchema.index({ requestedBy: 1, idempotencyKey: 1 }, { unique: true });
payoutSchema.index({ campaign: 1, status: 1, createdAt: -1 });
payoutSchema.index({ facilityId: 1, status: 1, createdAt: -1 });
payoutSchema.index(
  { campaign: 1, recipientType: 1, recipientId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
payoutSchema.index(
  { providerTransactionId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerTransactionId: { $type: 'string' } },
  }
);
payoutSchema.index(
  { providerOriginatorConversationId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerOriginatorConversationId: { $type: 'string' } },
  }
);
payoutSchema.index(
  { providerConversationId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerConversationId: { $type: 'string' } },
  }
);

module.exports = mongoose.model('Payout', payoutSchema);
