const mongoose = require('mongoose');

const fundraisingCampaignSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    medicalCondition: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    story: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: '',
    },
    goalAmountKes: {
      type: Number,
      required: true,
      min: 1,
      max: 100000000,
      validate: Number.isInteger,
    },
    consent: {
      confirmed: { type: Boolean, required: true },
      authority: {
        type: String,
        enum: ['patient', 'guardian', 'representative'],
        required: true,
      },
      campaignTitle: { type: Boolean, default: false },
      patientName: { type: Boolean, default: false },
      medicalCondition: { type: Boolean, default: false },
      story: { type: Boolean, default: false },
      recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
      recordedAt: { type: Date, required: true },
    },
    patientVerificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    requestVerificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'paused', 'closed'],
      default: 'draft',
      index: true,
    },
    verificationNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    payoutLockToken: {
      type: String,
      default: null,
      select: false,
    },
    payoutLockExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true }
);

fundraisingCampaignSchema.index({ status: 1, patientVerificationStatus: 1, requestVerificationStatus: 1 });
fundraisingCampaignSchema.index({ facilityId: 1, createdAt: -1 });

module.exports = mongoose.model('FundraisingCampaign', fundraisingCampaignSchema);
