const EmergencyCase = require('../models/EmergencyCase');
const Patient = require('../models/Patient');
const Referral = require('../models/Referral');
const User = require('../models/User');
const Facility = require('../models/Facility');
const { ROLES } = require('../config/config');

// @desc   Get dashboard statistics
// @route  GET /api/dashboard/stats
// @access Configured administrator
const getDashboardStats = async (req, res, next) => {
  try {
    const facilityFilter = req.facilityFilter || {};
    const facilityDocumentFilter = req.facilityId ? { _id: req.facilityId } : {};
    const activeEmergencyFilter = {
      ...facilityFilter,
      status: { $in: ['reported', 'under_review', 'receiving_treatment'] },
    };
    const [
      totalFacilities,
      activeFacilities,
      totalPatients,
      activeEmergencies,
      criticalEmergencies,
      totalReferrals,
      pendingReferrals,
      completedCases,
      totalCases,
      systemUsers,
      totalDoctors,
      totalNurses,
      totalPharmacists,
      totalHealthcareWorkers,
      recentReports,
    ] = await Promise.all([
      Facility.countDocuments(facilityDocumentFilter),
      Facility.countDocuments({ ...facilityDocumentFilter, status: 'active' }),
      Patient.countDocuments({ ...facilityFilter, isActive: true }),
      EmergencyCase.countDocuments(activeEmergencyFilter),
      EmergencyCase.countDocuments({
        ...facilityFilter,
        priorityLevel: 'critical',
        status: { $ne: 'completed' },
      }),
      Referral.countDocuments(facilityFilter),
      Referral.countDocuments({ ...facilityFilter, status: 'pending' }),
      EmergencyCase.countDocuments({ ...facilityFilter, status: 'completed' }),
      EmergencyCase.countDocuments(facilityFilter),
      User.countDocuments({ ...facilityFilter, isActive: true }),
      User.countDocuments({ ...facilityFilter, isActive: true, role: ROLES.DOCTOR }),
      User.countDocuments({ ...facilityFilter, isActive: true, role: ROLES.NURSE }),
      User.countDocuments({ ...facilityFilter, isActive: true, role: ROLES.PHARMACIST }),
      User.countDocuments({
        ...facilityFilter,
        isActive: true,
        role: {
          $in: [
            ROLES.FACILITY_ADMIN,
            ROLES.DOCTOR,
            ROLES.NURSE,
            ROLES.PHARMACIST,
            ROLES.RECEPTIONIST,
            ROLES.LABORATORY_TECHNICIAN,
            ROLES.HEALTHCARE_WORKER,
            ROLES.COMMUNITY_HEALTH_WORKER,
          ],
        },
      }),
      EmergencyCase.find(facilityFilter)
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('patient', 'fullName')
        .select('patient priorityLevel status createdAt location')
        .lean(),
    ]);

    // Shape recentReports for frontend consumption
    const shapedReports = recentReports.map((c) => ({
      _id: c._id,
      patientName: c.patient?.fullName || 'Unknown Patient',
      priorityLevel: c.priorityLevel,
      status: c.status,
      location: c.location || '',
      dateReported: c.createdAt,
    }));

    res.json({
      success: true,
      data: {
        totalFacilities,
        activeFacilities,
        totalPatients,
        activeEmergencies,
        criticalEmergencies,
        totalReferrals,
        pendingReferrals,
        completedCases,
        totalCases,
        systemUsers,
        totalDoctors,
        totalNurses,
        totalPharmacists,
        totalHealthcareWorkers,
        recentReports: shapedReports,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getDashboardStats };
