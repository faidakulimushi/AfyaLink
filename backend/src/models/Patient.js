const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema(
  {
    facilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Facility',
      required: [true, 'Facility is required'],
    },
    fullName: {
      type: String,
      required: [true, 'Patient full name is required'],
      trim: true,
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    age: {
      type: Number,
      required: [true, 'Age is required'],
      min: [0, 'Age cannot be negative'],
      max: [150, 'Age cannot exceed 150'],
    },
    gender: {
      type: String,
      required: [true, 'Gender is required'],
      enum: ['male', 'female', 'other'],
    },
    phone: {
      type: String,
      trim: true,
    },
    campLocation: {
      type: String,
      required: [true, 'Camp location is required'],
      trim: true,
    },
    registeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Text index for search
patientSchema.index({ fullName: 'text', campLocation: 'text' });
patientSchema.index({ facilityId: 1, createdAt: -1 });

module.exports = mongoose.model('Patient', patientSchema);
