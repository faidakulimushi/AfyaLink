const mongoose = require('mongoose');
const EmergencyCase = require('../models/EmergencyCase');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const Patient = require('../models/Patient');
const User = require('../models/User');
const Facility = require('../models/Facility');
const { ROLES } = require('../config/config');
const { getWriteFacilityId } = require('../middleware/facilityScope');
const { notifyHealthcareWorkers } = require('../services/notificationService');
const { sendEmergencyAlertEmail } = require('../services/emailService');

// @desc   Create emergency case
// @route  POST /api/emergency
// @access Refugee, CHW, Healthcare Worker, Admin
const createEmergencyCase = async (req, res, next) => {
  try {
    const { patient, symptoms, priorityLevel, location, notes } = req.body;
    const facilityId = await getWriteFacilityId(req);
    if (!facilityId) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }
    const activeFacility = await Facility.findOne({ _id: facilityId, status: 'active' }).select('_id');
    if (!activeFacility) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }
    const authorizedPatient = await Patient.findOne({ _id: patient, facilityId }).select('_id');
    if (!authorizedPatient) {
      return res.status(404).json({ success: false, message: 'Patient not found in your facility.' });
    }

    const emergencyCase = await EmergencyCase.create({
      facilityId,
      patient,
      symptoms,
      priorityLevel,
      location,
      notes,
      reportedBy: req.user._id,
    });
    await PatientAccessAudit.create({
      facilityId,
      patient,
      performedBy: req.user._id,
      action: 'reported_emergency',
      resourceId: emergencyCase._id,
    });

    await emergencyCase.populate([
      { path: 'patient', select: 'fullName age gender campLocation' },
      { path: 'reportedBy', select: 'fullName role' },
    ]);

    // Notify healthcare workers (in-app) and send email alert
    await notifyHealthcareWorkers(emergencyCase);
    await sendEmergencyAlertEmail(emergencyCase);

    res.status(201).json({ success: true, message: 'Emergency case reported.', emergencyCase });
  } catch (error) {
    next(error);
  }
};

// @desc   Get all emergency cases
// @route  GET /api/emergency
// @access Healthcare Worker, CHW, Admin
const getAllEmergencyCases = async (req, res, next) => {
  try {
    const { status, priorityLevel, page = 1, limit = 20 } = req.query;
    const filter = { ...req.facilityFilter };
    if (status) filter.status = status;
    if (priorityLevel) filter.priorityLevel = priorityLevel;

    // Refugees only see their own reports
    if (req.user.role === 'refugee') {
      filter.reportedBy = req.user._id;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await EmergencyCase.countDocuments(filter);
    const cases = await EmergencyCase.find(filter)
      .populate('patient', 'fullName age gender campLocation')
      .populate('reportedBy', 'fullName role')
      .populate('assignedTo', 'fullName role')
      .sort({ reportedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      cases,
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get single emergency case
// @route  GET /api/emergency/:id
// @access Private
const getEmergencyCaseById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid emergency case ID is required.' });
    }

    const filter = {
      _id: req.params.id,
      ...req.facilityFilter,
    };
    if (req.user.role === ROLES.REFUGEE) filter.reportedBy = req.user._id;

    const emergencyCase = await EmergencyCase.findOne(filter)
      .populate('patient', 'fullName age gender campLocation phone')
      .populate('reportedBy', 'fullName role')
      .populate('assignedTo', 'fullName role');

    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found.' });
    }

    await PatientAccessAudit.create({
      facilityId: emergencyCase.facilityId,
      patient: emergencyCase.patient._id,
      performedBy: req.user._id,
      action: 'viewed_emergency',
      resourceId: emergencyCase._id,
    });
    res.json({ success: true, emergencyCase });
  } catch (error) {
    next(error);
  }
};

// @desc   Update emergency case status
// @route  PATCH /api/emergency/:id/status
// @access Healthcare Worker, CHW, Admin
const updateStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const updates = { status };
    if (notes) updates.notes = notes;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid emergency case ID is required.' });
    }

    const emergencyCase = await EmergencyCase.findOneAndUpdate(
      { _id: req.params.id, ...req.facilityFilter },
      updates,
      {
      new: true,
      runValidators: true,
      }
    )
      .populate('patient', 'fullName age gender campLocation')
      .populate('reportedBy', 'fullName role');

    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found.' });
    }
    await PatientAccessAudit.create({
      facilityId: emergencyCase.facilityId,
      patient: emergencyCase.patient._id,
      performedBy: req.user._id,
      action: 'updated_emergency',
      resourceId: emergencyCase._id,
    });

    res.json({ success: true, message: 'Status updated.', emergencyCase });
  } catch (error) {
    next(error);
  }
};

// @desc   Assign case to a healthcare worker
// @route  PATCH /api/emergency/:id/assign
// @access Admin, Healthcare Worker
const assignCase = async (req, res, next) => {
  try {
    const { assignedTo } = req.body;
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(assignedTo)) {
      return res.status(400).json({
        success: false,
        message: 'Valid emergency case and staff IDs are required.',
      });
    }

    const existingCase = await EmergencyCase.findOne({
      _id: req.params.id,
      ...req.facilityFilter,
    }).select('facilityId patient');
    if (!existingCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found.' });
    }

    const staffMember = await User.findOne({
      _id: assignedTo,
      facilityId: existingCase.facilityId,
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
    }).select('_id');
    if (!staffMember) {
      return res.status(404).json({ success: false, message: 'Active staff member not found in this facility.' });
    }

    const emergencyCase = await EmergencyCase.findOneAndUpdate(
      { _id: req.params.id, ...req.facilityFilter },
      { assignedTo },
      { new: true, runValidators: true }
    )
      .populate('patient', 'fullName')
      .populate('assignedTo', 'fullName role');

    if (!emergencyCase) {
      return res.status(404).json({ success: false, message: 'Emergency case not found.' });
    }
    await PatientAccessAudit.create({
      facilityId: existingCase.facilityId,
      patient: existingCase.patient,
      performedBy: req.user._id,
      action: 'assigned_emergency',
      resourceId: emergencyCase._id,
    });

    res.json({ success: true, message: 'Case assigned.', emergencyCase });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createEmergencyCase,
  getAllEmergencyCases,
  getEmergencyCaseById,
  updateStatus,
  assignCase,
};
