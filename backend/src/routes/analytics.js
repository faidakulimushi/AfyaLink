const express = require('express');
const {
  getDashboardStats,
  getEmergencyAnalytics,
  getReferralAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/auth');
const { authorize, healthcareStaff } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');
const { ROLES } = require('../config/config');

const router = express.Router();

router.use(protect, attachFacilityScope);

router.get('/dashboard', healthcareStaff, getDashboardStats);
router.get('/emergencies', healthcareStaff, getEmergencyAnalytics);
router.get('/referrals', authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN, ROLES.HEALTHCARE_WORKER, ROLES.DOCTOR), getReferralAnalytics);

module.exports = router;
