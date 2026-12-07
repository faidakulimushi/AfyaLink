const mongoose = require('mongoose');

const payoutRecipientSchema = new mongoose.Schema(
  {
    recipientType: {
      type: String,
      enum: ['patient', 'facility'],
      required: true,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: true,
      index: true,
    },
    recipientName: {
      type: String,
      required: true,
      maxlength: 120,
    },
    phoneHash: {
      type: String,
      required: true,
      select: false,
    },
    phoneLast4: {
      type: String,
      required: true,
      match: /^\d{4}$/,
    },
    verificationNotes: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 500,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    verifiedAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

payoutRecipientSchema.index(
  { recipientType: 1, recipientId: 1 },
  { unique: true }
);
payoutRecipientSchema.index({ facilityId: 1, isVerified: 1 });

module.exports = mongoose.model('PayoutRecipient', payoutRecipientSchema);
