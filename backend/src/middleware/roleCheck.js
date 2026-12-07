const { ROLES, DASHBOARD_ADMIN_EMAIL } = require('../config/config');

/**
 * Restrict routes to specific roles
 * @param  {...string} roles - allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated.' });
    }

    const userEmail = typeof req.user.email === 'string'
      ? req.user.email.trim().toLowerCase()
      : '';
    if (req.user.role === ROLES.SUPER_ADMIN && userEmail !== DASHBOARD_ADMIN_EMAIL) {
      return res.status(403).json({ success: false, message: 'This administrator account is not authorized.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    next();
  };
};

const authorizeDashboardAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const email = typeof req.user.email === 'string'
    ? req.user.email.trim().toLowerCase()
    : '';
  const isMainAdmin =
    req.user.role === ROLES.SUPER_ADMIN && email === DASHBOARD_ADMIN_EMAIL;
  const isFacilityAdmin =
    req.user.role === ROLES.FACILITY_ADMIN && Boolean(req.user.facilityId);
  if (!isMainAdmin && !isFacilityAdmin) {
    return res.status(403).json({
      success: false,
      message: 'An authorized administrator account is required to access the dashboard.',
    });
  }

  next();
};

/**
 * Main administrator only shortcut
 */
const adminOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }
  const email = typeof req.user.email === 'string'
    ? req.user.email.trim().toLowerCase()
    : '';
  if (req.user.role !== ROLES.SUPER_ADMIN || email !== DASHBOARD_ADMIN_EMAIL) {
    return res.status(403).json({
      success: false,
      message: 'Only the configured main administrator can perform this action.',
    });
  }
  next();
};

const staffManagement = authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN);

/**
 * Healthcare staff + admin
 */
const healthcareStaff = authorize(
  ROLES.SUPER_ADMIN,
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.RECEPTIONIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.HEALTHCARE_WORKER,
  ROLES.COMMUNITY_HEALTH_WORKER,
);

const clinicalStaff = authorize(
  ROLES.SUPER_ADMIN,
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.HEALTHCARE_WORKER,
  ROLES.COMMUNITY_HEALTH_WORKER,
  ROLES.ADMIN,
  ROLES.ADMIN
);

/**
 * All authenticated users
 */
const allRoles = authorize(
  ROLES.SUPER_ADMIN,
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.RECEPTIONIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.REFUGEE,
  ROLES.COMMUNITY_HEALTH_WORKER,
  ROLES.HEALTHCARE_WORKER,
  ROLES.ADMIN
);

module.exports = {
  authorize,
  authorizeDashboardAdmin,
  staffManagement,
  adminOnly,
  healthcareStaff,
  clinicalStaff,
  allRoles,
};
