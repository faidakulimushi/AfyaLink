const EmergencyCase = require('../models/EmergencyCase');
const Patient = require('../models/Patient');
const Referral = require('../models/Referral');
const User = require('../models/User');

// @desc   Get dashboard stats
// @route  GET /api/analytics/dashboard
// @access Healthcare Worker, CHW, Admin
const getDashboardStats = async (req, res, next) => {
  try {
    const facilityFilter = req.facilityFilter;
    const [
      totalPatients,
      totalCases,
      activeCases,
      criticalCases,
      totalReferrals,
      pendingReferrals,
      completedCases,
      totalUsers,
    ] = await Promise.all([
      Patient.countDocuments({ isActive: true, ...facilityFilter }),
      EmergencyCase.countDocuments(facilityFilter),
      EmergencyCase.countDocuments({
        ...facilityFilter,
        status: { $in: ['reported', 'under_review', 'receiving_treatment'] },
      }),
      EmergencyCase.countDocuments({
        ...facilityFilter,
        priorityLevel: 'critical',
        status: { $nin: ['completed'] },
      }),
      Referral.countDocuments(facilityFilter),
      Referral.countDocuments({ ...facilityFilter, status: 'pending' }),
      EmergencyCase.countDocuments({ ...facilityFilter, status: 'completed' }),
      User.countDocuments({ isActive: true, ...facilityFilter }),
    ]);

    res.json({
      success: true,
      stats: {
        totalPatients,
        totalCases,
        activeCases,
        criticalCases,
        totalReferrals,
        pendingReferrals,
        completedCases,
        totalUsers,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get emergency case analytics
// @route  GET /api/analytics/emergencies
// @access Healthcare Worker, CHW, Admin
const getEmergencyAnalytics = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const facilityFilter = req.facilityFilter;
    const since = new Date();
    since.setDate(since.getDate() - parseInt(days));

    const [byPriority, byStatus, dailyCases, avgResponseTime] = await Promise.all([
      EmergencyCase.aggregate([
        { $match: { ...facilityFilter, reportedAt: { $gte: since } } },
        { $group: { _id: '$priorityLevel', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      EmergencyCase.aggregate([
        { $match: { ...facilityFilter, reportedAt: { $gte: since } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      EmergencyCase.aggregate([
        { $match: { ...facilityFilter, reportedAt: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$reportedAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      EmergencyCase.aggregate([
        { $match: { ...facilityFilter, responseTime: { $exists: true, $ne: null } } },
        { $group: { _id: null, avgMinutes: { $avg: '$responseTime' } } },
      ]),
    ]);

    res.json({
      success: true,
      analytics: {
        byPriority,
        byStatus,
        dailyCases,
        avgResponseTime: avgResponseTime.length
          ? Math.round(avgResponseTime[0].avgMinutes)
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get referral analytics
// @route  GET /api/analytics/referrals
// @access Healthcare Worker, Admin
const getReferralAnalytics = async (req, res, next) => {
  try {
    const facilityFilter = req.facilityFilter;
    const [byStatus, topFacilities] = await Promise.all([
      Referral.aggregate([
        { $match: facilityFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Referral.aggregate([
        { $match: facilityFilter },
        { $group: { _id: '$destinationFacility', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    res.json({ success: true, analytics: { byStatus, topFacilities } });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardStats, getEmergencyAnalytics, getReferralAnalytics };
