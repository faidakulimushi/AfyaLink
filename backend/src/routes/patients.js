const express = require('express');
const {
  createPatient,
  getAllPatients,
  getPatientById,
  createClinicalVisit,
  updatePatient,
  deletePatient,
  getPatientAudit,
} = require('../controllers/patientController');
const {
  getActiveCarePatients,
  getHandoverStaff,
  createHandover,
} = require('../controllers/handoverController');
const { protect } = require('../middleware/auth');
const {
  authorize,
  healthcareStaff,
  clinicalStaff,
} = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');
const { patientValidators, handoverValidators } = require('../utils/validators');
const { ROLES } = require('../config/config');

const router = express.Router();

router.use(protect, attachFacilityScope);

const patientListAccess = (req, res, next) => {
  const medicalFilter = ['condition', 'from', 'to'].some((key) => req.query[key]);
  return (medicalFilter ? clinicalStaff : healthcareStaff)(req, res, next);
};

router.post('/', healthcareStaff, patientValidators.create, createPatient);
router.get('/handover', clinicalStaff, getActiveCarePatients);
router.get('/handover/staff', clinicalStaff, getHandoverStaff);
router.get('/', patientListAccess, patientValidators.search, getAllPatients);
router.post('/:id/visits', clinicalStaff, patientValidators.createClinicalVisit, createClinicalVisit);
router.post('/:id/handovers', clinicalStaff, handoverValidators.create, createHandover);
router.get('/:id/audit', authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN), getPatientAudit);
router.get('/:id', clinicalStaff, getPatientById);
router.put('/:id', healthcareStaff, updatePatient);
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.FACILITY_ADMIN), deletePatient);

module.exports = router;
