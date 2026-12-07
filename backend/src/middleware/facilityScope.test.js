jest.mock('../models/Facility');

const Facility = require('../models/Facility');
const { attachFacilityScope } = require('./facilityScope');
const { ROLES } = require('../config/config');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('attachFacilityScope', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('scopes facility administrators to their active facility', async () => {
    const facilityId = '507f1f77bcf86cd799439011';
    const req = {
      user: { role: ROLES.FACILITY_ADMIN, facilityId },
      query: {},
      body: {},
    };
    const res = createResponse();
    const next = jest.fn();
    Facility.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({ status: 'active' }),
    });

    await attachFacilityScope(req, res, next);

    expect(req.facilityId).toBe(facilityId);
    expect(req.facilityFilter).toEqual({ facilityId });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('rejects facility administrators requesting another facility', async () => {
    const req = {
      user: {
        role: ROLES.FACILITY_ADMIN,
        facilityId: '507f1f77bcf86cd799439011',
      },
      query: { facilityId: '507f1f77bcf86cd799439012' },
      body: {},
    };
    const res = createResponse();
    const next = jest.fn();

    await attachFacilityScope(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
    expect(Facility.findById).not.toHaveBeenCalled();
  });

  it('rejects unassigned facility administrators', async () => {
    const req = {
      user: { role: ROLES.FACILITY_ADMIN, facilityId: null },
      query: {},
      body: {},
    };
    const res = createResponse();
    const next = jest.fn();

    await attachFacilityScope(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('blocks staff from a suspended facility', async () => {
    const req = {
      user: {
        role: ROLES.FACILITY_ADMIN,
        facilityId: '507f1f77bcf86cd799439011',
      },
      query: {},
      body: {},
    };
    const res = createResponse();
    const next = jest.fn();
    Facility.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({ status: 'suspended' }),
    });

    await attachFacilityScope(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('limits super administrators to a selected facility when supplied', async () => {
    const facilityId = '507f1f77bcf86cd799439011';
    const req = {
      user: { role: ROLES.SUPER_ADMIN },
      query: { facilityId },
      body: {},
    };
    const res = createResponse();
    const next = jest.fn();

    await attachFacilityScope(req, res, next);

    expect(req.facilityFilter).toEqual({ facilityId });
    expect(next).toHaveBeenCalledTimes(1);
  });
});
