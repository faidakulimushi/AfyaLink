const mongoose = require('mongoose');

const facilitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Facility name is required'],
      trim: true,
      maxlength: [120, 'Facility name cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Facility code is required'],
      trim: true,
      uppercase: true,
      unique: true,
      match: [/^[A-Z0-9-]+$/, 'Facility code can only contain letters, numbers, and hyphens'],
    },
    type: {
      type: String,
      required: [true, 'Facility type is required'],
      enum: ['pharmacy', 'clinic', 'hospital', 'medical_centre', 'other'],
    },
    location: {
      type: String,
      required: [true, 'Facility location is required'],
      trim: true,
      maxlength: [200, 'Facility location cannot exceed 200 characters'],
    },
    physicalAddress: {
      type: String,
      trim: true,
      maxlength: [300, 'Physical address cannot exceed 300 characters'],
    },
    contactNumber: {
      type: String,
      trim: true,
      maxlength: [30, 'Contact number cannot exceed 30 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid facility email'],
    },
    administrator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deactivated'],
      default: 'active',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

facilitySchema.index(
  { isDefault: 1 },
  { unique: true, partialFilterExpression: { isDefault: true } }
);
facilitySchema.index({ status: 1, name: 1 });

module.exports = mongoose.model('Facility', facilitySchema);
