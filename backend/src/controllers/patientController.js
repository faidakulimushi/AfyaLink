const mongoose = require('mongoose');
const Patient = require('../models/Patient');
const EmergencyCase = require('../models/EmergencyCase');
const ClinicalVisit = require('../models/ClinicalVisit');
const Facility = require('../models/Facility');
const Referral = require('../models/Referral');
const ShiftHandover = require('../models/ShiftHandover');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const { getWriteFacilityId } = require('../middleware/facilityScope');
const { notifyFacilityRoles } = require('../services/notificationService');
const { NOTIFICATION_TYPES } = require('../config/config');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// @desc   Create patient
// @route  POST /api/patients
// @access CHW, Healthcare Worker, Admin
const createPatient = async (req, res, next) => {
  try {
    const { fullName, age, gender, phone, campLocation } = req.body;
    const facilityId = await getWriteFacilityId(req);
    if (!facilityId) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }
    const facility = await Facility.findOne({ _id: facilityId, status: 'active' }).select('_id');
    if (!facility) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }

    const patient = await Patient.create({
      fullName, age, gender, phone, campLocation,
      registeredBy: req.user._id,
      facilityId,
    });
    await PatientAccessAudit.create({
      facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'registered_patient',
      resourceId: patient._id,
    });
    await notifyFacilityRoles({
      facilityId,
      message: 'A new patient registration is ready for authorized care staff.',
      type: NOTIFICATION_TYPES.PATIENT_REGISTRATION,
      relatedId: patient._id,
      relatedModel: 'Patient',
    });
    res.status(201).json({ success: true, message: 'Patient created.', patient });
  } catch (error) {
    next(error);
  }
};

// @desc   Get all patients
// @route  GET /api/patients
// @access CHW, Healthcare Worker, Admin
const getAllPatients = async (req, res, next) => {
  try {
    const {
      search,
      condition,
      from,
      to,
      campLocation,
      page = 1,
      limit = 20,
    } = req.query;
    const filter = { isActive: true, ...req.facilityFilter };
    if (campLocation) filter.campLocation = { $regex: campLocation, $options: 'i' };

    if (search) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      const searchConditions = [
        { fullName: searchRegex },
        { campLocation: searchRegex },
      ];
      if (mongoose.isValidObjectId(search)) searchConditions.unshift({ _id: search });
      filter.$or = searchConditions;
    }

    if (condition || from || to) {
      const visitConditions = [];
      if (condition) {
        const conditionRegex = new RegExp(escapeRegex(condition.trim()), 'i');
        visitConditions.push({
          $or: [
            { diagnosis: conditionRegex },
            { symptoms: conditionRegex },
            { treatment: conditionRegex },
            { medication: conditionRegex },
          ],
        });
      }

      if (from || to) {
        const dateRange = {};
        if (from) {
          dateRange.$gte = from.includes('T')
            ? new Date(from)
            : new Date(`${from.slice(0, 10)}T00:00:00.000Z`);
        }
        if (to) {
          dateRange.$lte = to.includes('T')
            ? new Date(to)
            : new Date(`${to.slice(0, 10)}T23:59:59.999Z`);
        }
        if (
          (dateRange.$gte && Number.isNaN(dateRange.$gte.getTime())) ||
          (dateRange.$lte && Number.isNaN(dateRange.$lte.getTime())) ||
          (dateRange.$gte && dateRange.$lte && dateRange.$gte > dateRange.$lte)
        ) {
          return res.status(400).json({
            success: false,
            message: 'Enter a valid treatment date range.',
          });
        }
        visitConditions.push({
          $or: [
            { occurredAt: dateRange },
            { occurredAt: { $exists: false }, createdAt: dateRange },
          ],
        });
      }

      const visitFilter = { ...req.facilityFilter };
      if (visitConditions.length) visitFilter.$and = visitConditions;
      const matchingPatientIds = await ClinicalVisit.distinct('patient', visitFilter);
      filter._id = { $in: matchingPatientIds };
    }

    const pageNumber = Number.parseInt(page, 10);
    const pageLimit = Number.parseInt(limit, 10);
    const skip = (pageNumber - 1) * pageLimit;
    const total = await Patient.countDocuments(filter);
    const patients = await Patient.find(filter)
      .populate('registeredBy', 'fullName role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit);

    res.json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageLimit),
      patients,
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get single patient
// @route  GET /api/patients/:id
// @access CHW, Healthcare Worker, Admin
const getPatientById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }

    const patient = await Patient.findOne({
      _id: req.params.id,
      ...req.facilityFilter,
    }).populate('registeredBy', 'fullName role');
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });

    const emergencyCases = await EmergencyCase.find({
      patient: patient._id,
      ...req.facilityFilter,
    })
      .populate('reportedBy', 'fullName role')
      .populate('assignedTo', 'fullName role')
      .sort({ reportedAt: -1 })
      .lean();

    const clinicalVisits = await ClinicalVisit.find({
      patient: patient._id,
      ...req.facilityFilter,
    })
      .populate('recordedBy', 'fullName role')
      .sort({ occurredAt: -1, createdAt: -1 })
      .lean();

    const [referrals, handovers] = await Promise.all([
      Referral.find({ patient: patient._id, ...req.facilityFilter })
        .populate('createdBy', 'fullName role')
        .sort({ referralDate: -1, createdAt: -1 })
        .lean(),
      ShiftHandover.find({ patient: patient._id, ...req.facilityFilter })
        .populate('outgoingStaff', 'fullName role')
        .populate('incomingStaff', 'fullName role')
        .sort({ handedOverAt: -1, createdAt: -1 })
        .lean(),
    ]);

    await PatientAccessAudit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'viewed_record',
      resourceId: patient._id,
    });

    res.json({ success: true, patient, emergencyCases, clinicalVisits, referrals, handovers });
  } catch (error) {
    next(error);
  }
};

// @desc   Record a clinical visit for a patient
// @route  POST /api/patients/:id/visits
// @access Healthcare staff in the patient's facility
const createClinicalVisit = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }

    const patient = await Patient.findOne({
      _id: req.params.id,
      isActive: true,
      ...req.facilityFilter,
    }).select('_id facilityId');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const facility = await Facility.findOne({
      _id: patient.facilityId,
      status: 'active',
    }).select('_id');
    if (!facility) {
      return res.status(400).json({ success: false, message: 'An active facility is required.' });
    }

    const {
      symptoms,
      diagnosis,
      vitals,
      allergies,
      medicalHistory,
      testsAndResults,
      medication,
      treatment,
      followUpPlan,
      eventType,
      occurredAt,
      careStatus,
      pendingTasks,
    } = req.body;

    const clinicalVisit = await ClinicalVisit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      recordedBy: req.user._id,
      eventType,
      occurredAt,
      careStatus,
      symptoms,
      diagnosis,
      vitals,
      allergies,
      medicalHistory,
      testsAndResults,
      medication,
      treatment,
      followUpPlan,
      pendingTasks,
    });
    await clinicalVisit.populate('recordedBy', 'fullName role');
    await PatientAccessAudit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'recorded_visit',
      resourceId: clinicalVisit._id,
    });
    await notifyFacilityRoles({
      facilityId: patient.facilityId,
      message: 'A patient medical record has been updated by authorized care staff.',
      type: NOTIFICATION_TYPES.MEDICAL_UPDATE,
      relatedId: patient._id,
      relatedModel: 'Patient',
    });

    res.status(201).json({
      success: true,
      message: 'Clinical visit recorded.',
      clinicalVisit,
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Update patient
// @route  PUT /api/patients/:id
// @access CHW, Healthcare Worker, Admin
const updatePatient = async (req, res, next) => {
  try {
    const allowedFields = ['fullName', 'age', 'gender', 'phone', 'campLocation'];
    const updates = {};
    allowedFields.forEach((f) => {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    });

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }

    const patient = await Patient.findOneAndUpdate(
      { _id: req.params.id, ...req.facilityFilter },
      updates,
      {
      new: true,
      runValidators: true,
      }
    );
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });
    await PatientAccessAudit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'updated_patient',
      resourceId: patient._id,
    });
    res.json({ success: true, message: 'Patient updated.', patient });
  } catch (error) {
    next(error);
  }
};

// @desc   Delete patient (soft delete)
// @route  DELETE /api/patients/:id
// @access Admin
const deletePatient = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }

    const patient = await Patient.findOneAndUpdate(
      { _id: req.params.id, ...req.facilityFilter },
      { isActive: false },
      { new: true }
    );
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });
    await PatientAccessAudit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'deactivated_patient',
      resourceId: patient._id,
    });
    res.json({ success: true, message: 'Patient removed.' });
  } catch (error) {
    next(error);
  }
};

const getPatientAudit = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }
    const patient = await Patient.findOne({
      _id: req.params.id,
      ...req.facilityFilter,
    }).select('_id facilityId');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const auditEntries = await PatientAccessAudit.find({
      patient: patient._id,
      facilityId: patient.facilityId,
    })
      .populate('performedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ success: true, auditEntries });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPatient,
  getAllPatients,
  getPatientById,
  createClinicalVisit,
  updatePatient,
  deletePatient,
  getPatientAudit,
};
