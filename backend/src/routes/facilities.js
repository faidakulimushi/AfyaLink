const express = require('express');
const {
  getFacilities,
  getFacilityById,
  createFacility,
  updateFacility,
  updateFacilityStatus,
} = require('../controllers/facilityController');
const { protect } = require('../middleware/auth');
const { adminOnly, staffManagement } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');

const router = express.Router();

router.use(protect);
router.get('/', staffManagement, attachFacilityScope, getFacilities);
router.get('/:id', staffManagement, getFacilityById);
router.post('/', adminOnly, createFacility);
router.put('/:id', staffManagement, attachFacilityScope, updateFacility);
router.patch('/:id/status', adminOnly, updateFacilityStatus);

module.exports = router;
