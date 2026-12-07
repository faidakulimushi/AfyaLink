const express = require('express');
const {
  createEmergencyCase,
  getAllEmergencyCases,
  getEmergencyCaseById,
  updateStatus,
  assignCase,
} = require('../controllers/emergencyController');
const { protect } = require('../middleware/auth');
const { authorize, allRoles } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');
const { emergencyValidators } = require('../utils/validators');
const { ROLES } = require('../config/config');

const router = express.Router();

router.use(protect, attachFacilityScope);

// Any authenticated user can report an emergency
router.post('/', allRoles, emergencyValidators.create, createEmergencyCase);
router.get('/', allRoles, getAllEmergencyCases);
router.get('/:id', allRoles, getEmergencyCaseById);

// Only staff can update status
router.patch(
  '/:id/status',
  authorize(
    ROLES.SUPER_ADMIN,
    ROLES.FACILITY_ADMIN,
    ROLES.DOCTOR,
    ROLES.NURSE,
    ROLES.HEALTHCARE_WORKER,
    ROLES.COMMUNITY_HEALTH_WORKER
  ),
  emergencyValidators.updateStatus,
  updateStatus
);

router.patch(
  '/:id/assign',
  authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN, ROLES.DOCTOR, ROLES.HEALTHCARE_WORKER),
  assignCase
);

module.exports = router;
