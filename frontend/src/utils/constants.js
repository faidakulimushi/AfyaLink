export const ROLES = {
  REFUGEE: 'refugee',
  COMMUNITY_HEALTH_WORKER: 'community_health_worker',
  HEALTHCARE_WORKER: 'healthcare_worker',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
  FACILITY_ADMIN: 'facility_admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  PHARMACIST: 'pharmacist',
  RECEPTIONIST: 'receptionist',
  LABORATORY_TECHNICIAN: 'laboratory_technician',
};

export const DASHBOARD_ADMIN_EMAIL =
  import.meta.env.VITE_DASHBOARD_ADMIN_EMAIL?.trim().toLowerCase() || '';

export const ROLE_LABELS = {
  refugee: 'Refugee',
  community_health_worker: 'Community Health Worker',
  healthcare_worker: 'Healthcare Worker',
  admin: 'Administrator',
  super_admin: 'System Administrator',
  facility_admin: 'Facility Administrator',
  doctor: 'Doctor',
  nurse: 'Nurse',
  pharmacist: 'Pharmacist',
  receptionist: 'Receptionist',
  laboratory_technician: 'Laboratory Technician',
};

export const PRIORITY_LEVELS = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
};

export const PRIORITY_LABELS = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const CASE_STATUS = {
  REPORTED: 'reported',
  UNDER_REVIEW: 'under_review',
  RECEIVING_TREATMENT: 'receiving_treatment',
  REFERRED: 'referred',
  COMPLETED: 'completed',
};

export const CASE_STATUS_LABELS = {
  reported: 'Reported',
  under_review: 'Under Review',
  receiving_treatment: 'Receiving Treatment',
  referred: 'Referred',
  completed: 'Completed',
};

export const REFERRAL_STATUS_LABELS = {
  pending: 'Pending',
  accepted: 'Accepted',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const NOTIFICATION_TYPE_LABELS = {
  emergency: 'Emergency',
  referral: 'Referral',
  status_update: 'Status Update',
  general: 'General',
};
