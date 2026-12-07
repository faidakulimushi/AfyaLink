jest.mock('../models/ClinicalVisit');
jest.mock('../models/EmergencyCase');
jest.mock('../models/Patient');
jest.mock('../models/PatientAccessAudit');
jest.mock('../models/ShiftHandover');
jest.mock('../models/User');
jest.mock('../services/notificationService', () => ({
  notifyUsers: jest.fn(),
}));

const mongoose = require('mongoose');
const ClinicalVisit = require('../models/ClinicalVisit');
const EmergencyCase = require('../models/EmergencyCase');
const Patient = require('../models/Patient');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const ShiftHandover = require('../models/ShiftHandover');
const User = require('../models/User');
const { notifyUsers } = require('../services/notificationService');
const {
  createHandover,
  getActiveCarePatients,
} = require('./handoverController');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('clinical shift handovers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ClinicalVisit.aggregate.mockResolvedValue([{ careStatus: 'ongoing' }]);
    EmergencyCase.exists.mockResolvedValue(null);
  });

  it('rejects an incoming member who is not active clinical staff at the patient facility', async () => {
    Patient.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        facilityId: '507f191e810c19729de860ea',
      }),
    });
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(null),
    });
    const res = createResponse();

    await createHandover({
      params: { patientId: '507f1f77bcf86cd799439011' },
      facilityFilter: { facilityId: '507f191e810c19729de860ea' },
      user: { _id: '507f191e810c19729de860eb' },
      body: {
        incomingStaff: '507f191e810c19729de860ec',
        shiftStartedAt: '2026-12-07T08:00:00.000Z',
        shiftEndedAt: '2026-12-07T16:00:00.000Z',
        notes: 'Continue observation.',
        pendingTasks: [],
      },
    }, res, jest.fn());

    expect(User.findOne).toHaveBeenCalledWith(expect.objectContaining({
      facilityId: '507f191e810c19729de860ea',
      isActive: true,
      role: { $in: expect.any(Array) },
    }));
    expect(ShiftHandover.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('refuses to create a handover when the patient is no longer receiving care', async () => {
    ClinicalVisit.aggregate.mockResolvedValue([{ careStatus: 'completed' }]);
    Patient.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        facilityId: '507f191e810c19729de860ea',
      }),
    });
    const res = createResponse();

    await createHandover({
      params: { patientId: '507f1f77bcf86cd799439011' },
      facilityFilter: { facilityId: '507f191e810c19729de860ea' },
      user: { _id: '507f191e810c19729de860eb' },
      body: {
        incomingStaff: '507f191e810c19729de860ec',
        shiftStartedAt: '2026-12-07T08:00:00.000Z',
        shiftEndedAt: '2026-12-07T16:00:00.000Z',
        notes: 'No longer needed.',
        pendingTasks: [],
      },
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(User.findOne).not.toHaveBeenCalled();
    expect(ShiftHandover.create).not.toHaveBeenCalled();
  });

  it('stores the outgoing staff, incoming staff, shift times, notes, and tasks', async () => {
    const patientId = '507f1f77bcf86cd799439011';
    const facilityId = '507f191e810c19729de860ea';
    const outgoingStaff = '507f191e810c19729de860eb';
    const incomingStaff = '507f191e810c19729de860ec';
    const handover = { _id: new mongoose.Types.ObjectId(), populate: jest.fn() };
    handover.populate.mockResolvedValue(handover);
    Patient.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: patientId, facilityId }),
    });
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: incomingStaff }),
    });
    ShiftHandover.create.mockResolvedValue(handover);
    const res = createResponse();

    await createHandover({
      params: { patientId },
      facilityFilter: { facilityId },
      user: { _id: outgoingStaff },
      body: {
        incomingStaff,
        shiftStartedAt: '2026-12-07T08:00:00.000Z',
        shiftEndedAt: '2026-12-07T16:00:00.000Z',
        notes: 'Continue observation.',
        pendingTasks: ['Review result'],
      },
    }, res, jest.fn());

    expect(ShiftHandover.create).toHaveBeenCalledWith(expect.objectContaining({
      facilityId,
      patient: patientId,
      outgoingStaff,
      incomingStaff,
      notes: 'Continue observation.',
      pendingTasks: ['Review result'],
    }));
    expect(PatientAccessAudit.create).toHaveBeenCalledWith(expect.objectContaining({
      patient: patientId,
      performedBy: outgoingStaff,
      action: 'created_handover',
    }));
    expect(res.status).toHaveBeenCalledWith(201);
    expect(notifyUsers).toHaveBeenCalledWith(expect.objectContaining({
      facilityId,
      recipientIds: [outgoingStaff, incomingStaff],
      type: 'handover',
      relatedModel: 'ShiftHandover',
    }));
  });

  it('casts facility scope to ObjectId for the active-care aggregation', async () => {
    ClinicalVisit.aggregate.mockResolvedValue([]);
    EmergencyCase.find.mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([]),
    });
    const res = createResponse();
    const facilityId = '507f191e810c19729de860ea';

    await getActiveCarePatients({
      facilityFilter: { facilityId },
      user: { _id: '507f191e810c19729de860eb' },
    }, res, jest.fn());

    expect(ClinicalVisit.aggregate.mock.calls[0][0][0]).toEqual({
      $match: { facilityId: new mongoose.Types.ObjectId(facilityId) },
    });
    expect(res.json).toHaveBeenCalledWith({ success: true, patients: [] });
  });
});
