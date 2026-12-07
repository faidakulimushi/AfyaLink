const mongoose = require('mongoose');
const Referral = require('../models/Referral');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const EmergencyCase = require('../models/EmergencyCase');
const Patient = require('../models/Patient');
const Facility = require('../models/Facility');
const { CASE_STATUS } = require('../config/config');
const { getWriteFacilityId } = require('../middleware/facilityScope');

// @desc   Create referral
// @route  POST /api/referrals
// @access Healthcare Worker, Admin
const createReferral = async (req, res, next) => {
  try {
    const { patient, emergencyCase, destinationFacility, referralDate, reason, notes } = req.body;
    const facilityId = await getWriteFacilityId(req);
    if (!facilityId) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }
    const activeFacility = await Facility.findOne({ _id: facilityId, status: 'active' }).select('_id');
    if (!activeFacility) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }
    if (emergencyCase && !mongoose.isValidObjectId(emergencyCase)) {
      return res.status(400).json({ success: false, message: 'A valid emergency case ID is required.' });
    }

    const authorizedPatient = await Patient.findOne({ _id: patient, facilityId }).select('_id');
    if (!authorizedPatient) {
      return res.status(404).json({ success: false, message: 'Patient not found in your facility.' });
    }
    if (emergencyCase) {
      const authorizedCase = await EmergencyCase.findOne({
        _id: emergencyCase,
        facilityId,
      }).select('_id');
      if (!authorizedCase) {
        return res.status(404).json({ success: false, message: 'Emergency case not found in your facility.' });
      }
    }

    const referral = await Referral.create({
      facilityId,
      patient,
      emergencyCase,
      destinationFacility,
      referralDate,
      reason,
      notes,
      createdBy: req.user._id,
    });
    await PatientAccessAudit.create({
      facilityId,
      patient,
      performedBy: req.user._id,
      action: 'created_referral',
      resourceId: referral._id,
    });

    // Update emergency case status to referred
    if (emergencyCase) {
      await EmergencyCase.findOneAndUpdate({ _id: emergencyCase, facilityId }, {
        status: CASE_STATUS.REFERRED,
      });
    }

    await referral.populate([
      { path: 'patient', select: 'fullName age gender campLocation' },
      { path: 'createdBy', select: 'fullName role' },
    ]);

    res.status(201).json({ success: true, message: 'Referral created.', referral });
  } catch (error) {
    next(error);
  }
};

// @desc   Get all referrals
// @route  GET /api/referrals
// @access Healthcare Worker, CHW, Admin
const getAllReferrals = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { ...req.facilityFilter };
    if (status) filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Referral.countDocuments(filter);
    const referrals = await Referral.find(filter)
      .populate('patient', 'fullName age gender campLocation')
      .populate('emergencyCase', 'symptoms priorityLevel')
      .populate('createdBy', 'fullName role')
      .sort({ referralDate: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    res.json({
      success: true,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      referrals,
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get single referral
// @route  GET /api/referrals/:id
// @access Private
const getReferralById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid referral ID is required.' });
    }

    const referral = await Referral.findOne({
      _id: req.params.id,
      ...req.facilityFilter,
    })
      .populate('patient', 'fullName age gender campLocation phone')
      .populate('emergencyCase')
      .populate('createdBy', 'fullName role');

    if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
    await PatientAccessAudit.create({
      facilityId: referral.facilityId,
      patient: referral.patient._id,
      performedBy: req.user._id,
      action: 'viewed_referral',
      resourceId: referral._id,
    });
    res.json({ success: true, referral });
  } catch (error) {
    next(error);
  }
};

// @desc   Update referral status
// @route  PATCH /api/referrals/:id/status
// @access Healthcare Worker, Admin
const updateReferralStatus = async (req, res, next) => {
  try {
    const { status, notes } = req.body;
    const updates = { status };
    if (notes) updates.notes = notes;
    if (status === 'completed') updates.completedAt = new Date();

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid referral ID is required.' });
    }

    const referral = await Referral.findOneAndUpdate(
      { _id: req.params.id, ...req.facilityFilter },
      updates,
      {
      new: true,
      runValidators: true,
      }
    ).populate('patient', 'fullName');

    if (!referral) return res.status(404).json({ success: false, message: 'Referral not found.' });
    await PatientAccessAudit.create({
      facilityId: referral.facilityId,
      patient: referral.patient._id,
      performedBy: req.user._id,
      action: 'updated_referral',
      resourceId: referral._id,
    });
    res.json({ success: true, message: 'Referral status updated.', referral });
  } catch (error) {
    next(error);
  }
};

module.exports = { createReferral, getAllReferrals, getReferralById, updateReferralStatus };
