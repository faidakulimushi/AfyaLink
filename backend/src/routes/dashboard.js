const express = require('express');
const { getDashboardStats } = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');
const { authorizeDashboardAdmin } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');

const router = express.Router();

router.use(protect, attachFacilityScope);

router.get('/stats', authorizeDashboardAdmin, getDashboardStats);

module.exports = router;
