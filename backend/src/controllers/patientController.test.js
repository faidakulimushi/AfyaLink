jest.mock('../models/Patient');
jest.mock('../models/EmergencyCase');
jest.mock('../models/ClinicalVisit');
jest.mock('../models/Facility');
jest.mock('../models/Referral');
jest.mock('../models/ShiftHandover');
jest.mock('../models/PatientAccessAudit');
jest.mock('../services/notificationService', () => ({
  notifyFacilityRoles: jest.fn(),
}));
jest.mock('../middleware/facilityScope', () => ({
  getWriteFacilityId: jest.fn(),
}));

const Patient = require('../models/Patient');
const ClinicalVisit = require('../models/ClinicalVisit');
const Facility = require('../models/Facility');
const PatientAccessAudit = require('../models/PatientAccessAudit');
const { notifyFacilityRoles } = require('../services/notificationService');
const { getWriteFacilityId } = require('../middleware/facilityScope');
const { getAllPatients, createClinicalVisit, createPatient } = require('./patientController');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

const createPatientQuery = (result = []) => {
  const query = {
    populate: jest.fn(),
    sort: jest.fn(),
    skip: jest.fn(),
    limit: jest.fn(),
  };
  query.populate.mockReturnValue(query);
  query.sort.mockReturnValue(query);
  query.skip.mockReturnValue(query);
  query.limit.mockResolvedValue(result);
  return query;
};

describe('patient record search and clinical event recording', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('filters patients by condition and event date while retaining name search', async () => {
    const patientId = '507f1f77bcf86cd799439011';
    const patientQuery = createPatientQuery([]);
    Patient.countDocuments.mockResolvedValue(0);
    Patient.find.mockReturnValue(patientQuery);
    ClinicalVisit.distinct.mockResolvedValue([patientId]);
    const req = {
      query: {
        search: 'Sara',
        condition: 'malaria',
        from: '2026-12-01T00:00:00.000+03:00',
        to: '2026-12-07T23:59:59.999+03:00',
        page: '1',
        limit: '15',
      },
      facilityFilter: { facilityId: '507f191e810c19729de860ea' },
    };
    const res = createResponse();

    await getAllPatients(req, res, jest.fn());

    expect(ClinicalVisit.distinct).toHaveBeenCalledWith('patient', expect.objectContaining({
      facilityId: '507f191e810c19729de860ea',
      $and: expect.arrayContaining([
        {
          $or: expect.arrayContaining([
            { diagnosis: expect.any(RegExp) },
            { symptoms: expect.any(RegExp) },
            { treatment: expect.any(RegExp) },
            { medication: expect.any(RegExp) },
          ]),
        },
        {
          $or: expect.arrayContaining([
            { occurredAt: expect.objectContaining({ $gte: expect.any(Date), $lte: expect.any(Date) }) },
            { occurredAt: { $exists: false }, createdAt: expect.any(Object) },
          ]),
        },
      ]),
    }));
    const patientFilter = Patient.find.mock.calls[0][0];
    expect(patientFilter._id.$in).toEqual([patientId]);
    expect(patientFilter.$or).toEqual(expect.arrayContaining([
      { fullName: expect.any(RegExp) },
    ]));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ total: 0 }));
  });

  it('rejects reversed event date ranges before querying records', async () => {
    const res = createResponse();

    await getAllPatients({
      query: { from: '2026-12-07', to: '2026-12-01' },
      facilityFilter: {},
    }, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(ClinicalVisit.distinct).not.toHaveBeenCalled();
    expect(Patient.find).not.toHaveBeenCalled();
  });

  it('appends a clinical event with the entered date, author, and care status', async () => {
    const patientId = '507f1f77bcf86cd799439011';
    const facilityId = '507f191e810c19729de860ea';
    const eventDate = '2026-12-06T09:30:00.000Z';
    const visit = {
      _id: '507f191e810c19729de860eb',
      populate: jest.fn(),
    };
    visit.populate.mockResolvedValue(visit);
    Patient.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: patientId, facilityId }),
    });
    const Facility = require('../models/Facility');
    Facility.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: facilityId }),
    });
    ClinicalVisit.create.mockResolvedValue(visit);
    const res = createResponse();
    const next = jest.fn();

    await createClinicalVisit({
      params: { id: patientId },
      facilityFilter: { facilityId },
      user: { _id: '507f191e810c19729de860ec' },
      body: {
        eventType: 'treatment',
        occurredAt: eventDate,
        careStatus: 'ongoing',
        symptoms: 'Fever',
        diagnosis: 'Malaria',
        medication: 'Clinician-entered prescription',
        pendingTasks: ['Review test result'],
      },
    }, res, next);

    expect(ClinicalVisit.create).toHaveBeenCalledWith(expect.objectContaining({
      facilityId,
      patient: patientId,
      recordedBy: '507f191e810c19729de860ec',
      eventType: 'treatment',
      occurredAt: eventDate,
      careStatus: 'ongoing',
      diagnosis: 'Malaria',
      pendingTasks: ['Review test result'],
    }));
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
    expect(notifyFacilityRoles).toHaveBeenCalledWith(expect.objectContaining({
      facilityId,
      type: 'medical_update',
      relatedModel: 'Patient',
    }));
  });

  it('notifies authorized care staff when a patient is registered', async () => {
    const facilityId = '507f191e810c19729de860ea';
    const patient = { _id: '507f191e810c19729de860eb' };
    getWriteFacilityId.mockResolvedValue(facilityId);
    Facility.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: facilityId }),
    });
    Patient.create.mockResolvedValue(patient);
    PatientAccessAudit.create.mockResolvedValue({});
    const res = createResponse();

    await createPatient({
      body: { fullName: 'Patient name', age: 30, gender: 'female', campLocation: 'Camp' },
      user: { _id: '507f191e810c19729de860ec' },
    }, res, jest.fn());

    expect(notifyFacilityRoles).toHaveBeenCalledWith(expect.objectContaining({
      facilityId,
      type: 'patient_registration',
      relatedId: patient._id,
      relatedModel: 'Patient',
    }));
    expect(res.status).toHaveBeenCalledWith(201);
  });
});
