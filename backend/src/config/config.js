const NODE_ENV = process.env.NODE_ENV || 'development';
const JWT_SECRET = process.env.JWT_SECRET || (NODE_ENV === 'production' ? '' : 'fallback_secret');
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/afyalink';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const configuredAdminEmail = process.env.DASHBOARD_ADMIN_EMAIL || (
  NODE_ENV === 'production' ? '' : 'faidakulimushi431@gmail.com'
);
const DASHBOARD_ADMIN_EMAIL = configuredAdminEmail.trim().toLowerCase();

if (NODE_ENV === 'production') {
  if (JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters in production.');
  }
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must point to a hosted MongoDB database in production.');
  }
  if (!process.env.CLIENT_URL || !CLIENT_URL.startsWith('https://')) {
    throw new Error('CLIENT_URL must be the HTTPS origin of the production frontend.');
  }
  if (!DASHBOARD_ADMIN_EMAIL) {
    throw new Error('DASHBOARD_ADMIN_EMAIL must be configured in production.');
  }
}

module.exports = {
  JWT_SECRET,
  JWT_EXPIRE: process.env.JWT_EXPIRE || '7d',
  NODE_ENV,
  PORT: process.env.PORT || 5000,
  MONGO_URI,
  CLIENT_URL,
  DASHBOARD_ADMIN_EMAIL,

  ROLES: {
    SUPER_ADMIN: 'super_admin',
    FACILITY_ADMIN: 'facility_admin',
    DOCTOR: 'doctor',
    NURSE: 'nurse',
    PHARMACIST: 'pharmacist',
    RECEPTIONIST: 'receptionist',
    LABORATORY_TECHNICIAN: 'laboratory_technician',
    REFUGEE: 'refugee',
    COMMUNITY_HEALTH_WORKER: 'community_health_worker',
    HEALTHCARE_WORKER: 'healthcare_worker',
    ADMIN: 'admin',
  },

  PRIORITY_LEVELS: {
    CRITICAL: 'critical',
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
  },

  CASE_STATUS: {
    REPORTED: 'reported',
    UNDER_REVIEW: 'under_review',
    RECEIVING_TREATMENT: 'receiving_treatment',
    REFERRED: 'referred',
    COMPLETED: 'completed',
  },

  REFERRAL_STATUS: {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
  },

  NOTIFICATION_TYPES: {
    EMERGENCY: 'emergency',
    REFERRAL: 'referral',
    STATUS_UPDATE: 'status_update',
    GENERAL: 'general',
    PATIENT_REGISTRATION: 'patient_registration',
    MEDICAL_UPDATE: 'medical_update',
    DONATION: 'donation',
    PAYMENT_SUCCESS: 'payment_success',
    PAYMENT_FAILED: 'payment_failed',
    HANDOVER: 'handover',
    MEDICAL_ALERT: 'medical_alert',
  },
};
