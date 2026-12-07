const mongoose = require('mongoose');
const ClinicalVisit = require('../models/ClinicalVisit');
const EmergencyCase = require('../models/EmergencyCase');
const Patient = require('../models/Patient');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const ShiftHandover = require('../models/ShiftHandover');
const User = require('../models/User');
const { ROLES, NOTIFICATION_TYPES } = require('../config/config');
const { notifyUsers } = require('../services/notificationService');

const CLINICAL_ROLES = [
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.HEALTHCARE_WORKER,
  ROLES.COMMUNITY_HEALTH_WORKER,
];

const getActiveCarePatients = async (req, res, next) => {
  try {
    const aggregationFacilityFilter = { ...req.facilityFilter };
    if (aggregationFacilityFilter.facilityId) {
      aggregationFacilityFilter.facilityId = new mongoose.Types.ObjectId(
        aggregationFacilityFilter.facilityId
      );
    }
    const latestVisitGroups = await ClinicalVisit.aggregate([
      { $match: aggregationFacilityFilter },
      { $addFields: { effectiveAt: { $ifNull: ['$occurredAt', '$createdAt'] } } },
      { $sort: { patient: 1, effectiveAt: -1, createdAt: -1 } },
      {
        $group: {
          _id: '$patient',
          visit: { $first: '$$ROOT' },
        },
      },
    ]);
    const latestVisitByPatient = new Map(
      latestVisitGroups.map(({ _id, visit }) => [_id.toString(), visit])
    );
    const ongoingIds = latestVisitGroups
      .filter(({ visit }) => visit.careStatus === 'ongoing')
      .map(({ _id }) => _id);
    const activeEmergencyCases = await EmergencyCase.find({
      status: 'receiving_treatment',
      ...req.facilityFilter,
    })
      .sort({ reportedAt: -1 })
      .lean();
    const patientIds = [
      ...new Set([
        ...ongoingIds.map(String),
        ...activeEmergencyCases.map((item) => item.patient.toString()),
      ]),
    ].map((id) => new mongoose.Types.ObjectId(id));

    if (!patientIds.length) {
      return res.json({ success: true, patients: [] });
    }

    const patients = await Patient.find({
      _id: { $in: patientIds },
      isActive: true,
      ...req.facilityFilter,
    })
      .select('fullName age gender campLocation facilityId')
      .lean();
    const visibleIds = patients.map((patient) => patient._id.toString());
    const [latestHandovers, visitRecords] = await Promise.all([
      ShiftHandover.aggregate([
        {
          $match: {
            patient: { $in: patients.map((patient) => patient._id) },
            ...aggregationFacilityFilter,
          },
        },
        { $sort: { patient: 1, handedOverAt: -1, createdAt: -1 } },
        {
          $group: {
            _id: '$patient',
            handover: { $first: '$$ROOT' },
          },
        },
      ]),
      ClinicalVisit.find({
        _id: {
          $in: visibleIds
            .map((id) => latestVisitByPatient.get(id)?._id)
            .filter(Boolean),
        },
      })
        .populate('recordedBy', 'fullName role')
        .lean(),
    ]);
    const handoverIds = latestHandovers.map(({ handover }) => handover._id);
    const handoverRecords = await ShiftHandover.find({ _id: { $in: handoverIds } })
      .populate('outgoingStaff', 'fullName role')
      .populate('incomingStaff', 'fullName role')
      .lean();
    const latestHandoverByPatient = new Map(
      handoverRecords.map((handover) => [handover.patient.toString(), handover])
    );
    const visitByPatient = new Map(
      visitRecords.map((visit) => [visit.patient.toString(), visit])
    );
    const emergencyByPatient = new Map();
    activeEmergencyCases.forEach((emergencyCase) => {
      const key = emergencyCase.patient.toString();
      if (!emergencyByPatient.has(key)) emergencyByPatient.set(key, emergencyCase);
    });

    await PatientAccessAudit.insertMany(
      patients.map((patient) => ({
        facilityId: patient.facilityId,
        patient: patient._id,
        performedBy: req.user._id,
        action: 'viewed_handover_board',
      }))
    );

    const results = patients.map((patient) => {
      const key = patient._id.toString();
      const visit = visitByPatient.get(key);
      const emergencyCase = emergencyByPatient.get(key);
      const handover = latestHandoverByPatient.get(key);
      const latestVisitAt = visit?.occurredAt || visit?.createdAt;
      const lastTreatmentAt = [
        latestVisitAt,
        emergencyCase?.reportedAt,
      ]
        .filter(Boolean)
        .sort((left, right) => new Date(right) - new Date(left))[0] || null;
      const handoverIsNewer = handover &&
        new Date(handover.handedOverAt) > new Date(visit?.createdAt || 0);
      return {
        patient,
        careStatus: visit?.careStatus === 'ongoing' || emergencyCase
          ? 'ongoing'
          : 'completed',
        condition: visit?.diagnosis || visit?.symptoms || emergencyCase?.symptoms || '',
        treatment: visit?.treatment || '',
        medication: visit?.medication || '',
        lastTreatmentAt,
        pendingTasks: handoverIsNewer
          ? handover.pendingTasks
          : (visit?.pendingTasks || handover?.pendingTasks || []),
        latestHandover: handover || null,
        emergencyCase: emergencyCase
          ? {
            status: emergencyCase.status,
            priorityLevel: emergencyCase.priorityLevel,
            reportedAt: emergencyCase.reportedAt,
          }
          : null,
      };
    }).sort((left, right) => (
      new Date(right.lastTreatmentAt || 0) - new Date(left.lastTreatmentAt || 0)
    ));

    res.json({ success: true, patients: results });
  } catch (error) {
    next(error);
  }
};

const getHandoverStaff = async (req, res, next) => {
  try {
    const { patientId } = req.query;
    if (!mongoose.isValidObjectId(patientId)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }
    const patient = await Patient.findOne({
      _id: patientId,
      isActive: true,
      ...req.facilityFilter,
    }).select('facilityId');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }

    const staff = await User.find({
      facilityId: patient.facilityId,
      isActive: true,
      role: { $in: CLINICAL_ROLES },
    })
      .select('fullName role')
      .sort({ fullName: 1 })
      .lean();
    res.json({ success: true, staff });
  } catch (error) {
    next(error);
  }
};

const createHandover = async (req, res, next) => {
  try {
    const { patientId } = req.params;
    const {
      incomingStaff,
      shiftStartedAt,
      shiftEndedAt,
      notes,
      pendingTasks = [],
    } = req.body;
    if (!mongoose.isValidObjectId(patientId)) {
      return res.status(400).json({ success: false, message: 'A valid patient ID is required.' });
    }
    const patient = await Patient.findOne({
      _id: patientId,
      isActive: true,
      ...req.facilityFilter,
    }).select('_id facilityId');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }
    const [latestVisit, activeEmergency] = await Promise.all([
      ClinicalVisit.aggregate([
        { $match: { patient: patient._id, facilityId: patient.facilityId } },
        { $addFields: { effectiveAt: { $ifNull: ['$occurredAt', '$createdAt'] } } },
        { $sort: { effectiveAt: -1, createdAt: -1 } },
        { $limit: 1 },
        { $project: { careStatus: 1 } },
      ]),
      EmergencyCase.exists({
        patient: patient._id,
        facilityId: patient.facilityId,
        status: 'receiving_treatment',
      }),
    ]);
    if (latestVisit[0]?.careStatus !== 'ongoing' && !activeEmergency) {
      return res.status(409).json({
        success: false,
        message: 'A handover can only be recorded for a patient currently receiving care.',
      });
    }
    if (String(incomingStaff) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: 'Choose a different incoming staff member.',
      });
    }
    const incoming = await User.findOne({
      _id: incomingStaff,
      facilityId: patient.facilityId,
      isActive: true,
      role: { $in: CLINICAL_ROLES },
    }).select('_id');
    if (!incoming) {
      return res.status(404).json({
        success: false,
        message: 'Active clinical staff member not found in this facility.',
      });
    }

    const shiftStart = new Date(shiftStartedAt);
    const shiftEnd = new Date(shiftEndedAt);
    if (
      Number.isNaN(shiftStart.getTime()) ||
      Number.isNaN(shiftEnd.getTime()) ||
      shiftEnd < shiftStart
    ) {
      return res.status(400).json({
        success: false,
        message: 'Shift end time must be the same as or later than its start time.',
      });
    }

    const handover = await ShiftHandover.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      outgoingStaff: req.user._id,
      incomingStaff: incoming._id,
      shiftStartedAt: shiftStart,
      shiftEndedAt: shiftEnd,
      notes,
      pendingTasks,
    });
    await handover.populate([
      { path: 'outgoingStaff', select: 'fullName role' },
      { path: 'incomingStaff', select: 'fullName role' },
    ]);
    await PatientAccessAudit.create({
      facilityId: patient.facilityId,
      patient: patient._id,
      performedBy: req.user._id,
      action: 'created_handover',
      resourceId: handover._id,
    });
    await notifyUsers({
      facilityId: patient.facilityId,
      recipientIds: [req.user._id, incoming._id],
      message: 'A patient shift handover is ready for your review.',
      type: NOTIFICATION_TYPES.HANDOVER,
      relatedId: handover._id,
      relatedModel: 'ShiftHandover',
    });

    res.status(201).json({
      success: true,
      message: 'Shift handover saved.',
      handover,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getActiveCarePatients,
  getHandoverStaff,
  createHandover,
};
