const mongoose = require('mongoose');
const { PRIORITY_LEVELS, CASE_STATUS } = require('../config/config');

const emergencyCaseSchema = new mongoose.Schema(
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
    symptoms: {
      type: String,
      required: [true, 'Symptoms description is required'],
      trim: true,
      maxlength: [1000, 'Symptoms description cannot exceed 1000 characters'],
    },
    priorityLevel: {
      type: String,
      enum: Object.values(PRIORITY_LEVELS),
      required: [true, 'Priority level is required'],
    },
    status: {
      type: String,
      enum: Object.values(CASE_STATUS),
      default: CASE_STATUS.REPORTED,
    },
    location: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Notes cannot exceed 2000 characters'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reportedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
    },
    responseTime: {
      type: Number, // in minutes
    },
  },
  {
    timestamps: true,
  }
);

// Calculate response time when status changes to receiving_treatment
emergencyCaseSchema.pre('save', function (next) {
  if (
    this.isModified('status') &&
    this.status === 'receiving_treatment' &&
    this.reportedAt
  ) {
    this.responseTime = Math.round(
      (new Date() - this.reportedAt) / (1000 * 60)
    );
  }
  if (this.isModified('status') && this.status === 'completed') {
    this.resolvedAt = new Date();
  }
  next();
});

emergencyCaseSchema.index({ status: 1, priorityLevel: 1 });
emergencyCaseSchema.index({ reportedAt: -1 });
emergencyCaseSchema.index({ facilityId: 1, reportedAt: -1 });

module.exports = mongoose.model('EmergencyCase', emergencyCaseSchema);
