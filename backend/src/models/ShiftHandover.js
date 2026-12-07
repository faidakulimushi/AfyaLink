const mongoose = require('mongoose');

const shiftHandoverSchema = new mongoose.Schema(
  {
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    outgoingStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    incomingStaff: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    shiftStartedAt: {
      type: Date,
      required: true,
    },
    shiftEndedAt: {
      type: Date,
      required: true,
    },
    handedOverAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    notes: {
      type: String,
      required: [true, 'Handover notes are required'],
      trim: true,
      maxlength: [4000, 'Handover notes cannot exceed 4000 characters'],
    },
    pendingTasks: [{
      type: String,
      trim: true,
      maxlength: [500, 'A pending task cannot exceed 500 characters'],
    }],
  },
  { timestamps: true }
);

shiftHandoverSchema.index({ facilityId: 1, patient: 1, handedOverAt: -1 });
shiftHandoverSchema.index({ incomingStaff: 1, handedOverAt: -1 });

module.exports = mongoose.model('ShiftHandover', shiftHandoverSchema);
