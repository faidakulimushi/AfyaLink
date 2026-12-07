const mongoose = require('mongoose');

const vitalsSchema = new mongoose.Schema(
  {
    temperatureC: { type: Number, min: 25, max: 45 },
    bloodPressureSystolic: { type: Number, min: 0, max: 300 },
    bloodPressureDiastolic: { type: Number, min: 0, max: 300 },
    heartRateBpm: { type: Number, min: 0, max: 300 },
    respiratoryRate: { type: Number, min: 0, max: 120 },
    oxygenSaturationPercent: { type: Number, min: 0, max: 100 },
    weightKg: { type: Number, min: 0, max: 500 },
  },
  { _id: false }
);

const VISIT_EVENT_TYPES = [
  'clinical_visit',
  'diagnosis',
  'treatment',
  'medication',
  'medical_review',
  'lab_result',
  'admission',
  'discharge',
  'staff_note',
];

const clinicalVisitSchema = new mongoose.Schema(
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
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Staff member is required'],
    },
    eventType: {
      type: String,
      enum: VISIT_EVENT_TYPES,
      default: 'clinical_visit',
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    careStatus: {
      type: String,
      enum: ['ongoing', 'completed'],
      default: 'ongoing',
    },
    symptoms: {
      type: String,
      required: [true, 'Symptoms or reason for visit is required'],
      trim: true,
      maxlength: [2000, 'Symptoms cannot exceed 2000 characters'],
    },
    diagnosis: { type: String, trim: true, maxlength: 1000 },
    vitals: { type: vitalsSchema, default: undefined },
    allergies: { type: String, trim: true, maxlength: 2000 },
    medicalHistory: { type: String, trim: true, maxlength: 3000 },
    testsAndResults: { type: String, trim: true, maxlength: 4000 },
    medication: { type: String, trim: true, maxlength: 3000 },
    treatment: { type: String, trim: true, maxlength: 4000 },
    followUpPlan: { type: String, trim: true, maxlength: 2000 },
    pendingTasks: [{
      type: String,
      trim: true,
      maxlength: [500, 'A pending task cannot exceed 500 characters'],
    }],
  },
  { timestamps: true }
);

clinicalVisitSchema.index({ facilityId: 1, patient: 1, occurredAt: -1, createdAt: -1 });
clinicalVisitSchema.index({ facilityId: 1, eventType: 1, occurredAt: -1 });

module.exports = mongoose.model('ClinicalVisit', clinicalVisitSchema);
