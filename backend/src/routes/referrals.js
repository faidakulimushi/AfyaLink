const express = require('express');
const {
  createReferral,
  getAllReferrals,
  getReferralById,
  updateReferralStatus,
} = require('../controllers/referralController');
const { protect } = require('../middleware/auth');
const { authorize, healthcareStaff } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');
const { referralValidators } = require('../utils/validators');
const { ROLES } = require('../config/config');

const router = express.Router();

router.use(protect, attachFacilityScope);

router.post(
  '/',
  authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTHCARE_WORKER),
  referralValidators.create,
  createReferral
);
router.get('/', healthcareStaff, getAllReferrals);
router.get('/:id', healthcareStaff, getReferralById);
router.patch(
  '/:id/status',
  authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTHCARE_WORKER),
  updateReferralStatus
);

module.exports = router;
