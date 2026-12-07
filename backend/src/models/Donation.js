const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema(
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
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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
    method: {
      type: String,
      enum: ['mpesa', 'stripe'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'successful', 'failed'],
      default: 'pending',
      index: true,
    },
    providerTransactionId: {
      type: String,
      default: null,
    },
    providerReceipt: {
      type: String,
      default: null,
    },
    providerMerchantRequestId: {
      type: String,
      default: null,
    },
    providerCheckoutUrl: {
      type: String,
      default: null,
    },
    mpesaPhoneHash: {
      type: String,
      default: null,
      select: false,
    },
    providerResultCode: {
      type: String,
      default: null,
    },
    failureReason: {
      type: String,
      maxlength: 500,
      default: '',
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

donationSchema.index({ donor: 1, idempotencyKey: 1 }, { unique: true });
donationSchema.index({ campaign: 1, status: 1, createdAt: -1 });
donationSchema.index({ facilityId: 1, status: 1, createdAt: -1 });
donationSchema.index(
  { method: 1, providerTransactionId: 1 },
  {
    unique: true,
    partialFilterExpression: { providerTransactionId: { $type: 'string' } },
  }
);
donationSchema.index(
  { method: 1, providerReceipt: 1 },
  {
    unique: true,
    partialFilterExpression: { providerReceipt: { $type: 'string' } },
  }
);

module.exports = mongoose.model('Donation', donationSchema);
