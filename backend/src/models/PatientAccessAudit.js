const mongoose = require('mongoose');

const patientAccessAuditSchema = new mongoose.Schema(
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
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'viewed_record',
        'viewed_emergency',
        'viewed_referral',
        'viewed_handover_board',
        'registered_patient',
        'recorded_visit',
        'updated_patient',
        'deactivated_patient',
        'created_handover',
        'reported_emergency',
        'updated_emergency',
        'assigned_emergency',
        'created_referral',
        'updated_referral',
      ],
      required: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
    },
  },
  { timestamps: true }
);

patientAccessAuditSchema.index({ facilityId: 1, patient: 1, createdAt: -1 });
patientAccessAuditSchema.index({ performedBy: 1, createdAt: -1 });

module.exports = mongoose.model('PatientAccessAudit', patientAccessAuditSchema);
