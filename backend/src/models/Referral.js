const mongoose = require('mongoose');
const { REFERRAL_STATUS } = require('../config/config');

const referralSchema = new mongoose.Schema(
  {
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: [true, 'Facility is required'],
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: [true, 'Patient is required'],
    },
    emergencyCase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyCase',
    },
    destinationFacility: {
      type: String,
      required: [true, 'Destination facility is required'],
      trim: true,
    },
    referralDate: {
      type: Date,
      required: [true, 'Referral date is required'],
    },
    status: {
      type: String,
      enum: Object.values(REFERRAL_STATUS),
      default: REFERRAL_STATUS.PENDING,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [1000, 'Reason cannot exceed 1000 characters'],
    },
    notes: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

referralSchema.index({ status: 1 });
referralSchema.index({ referralDate: -1 });
referralSchema.index({ facilityId: 1, referralDate: -1 });

module.exports = mongoose.model('Referral', referralSchema);
