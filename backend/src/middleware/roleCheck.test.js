const {
  authorize,
  authorizeDashboardAdmin,
  clinicalStaff,
} = require('./roleCheck');
const { ROLES, DASHBOARD_ADMIN_EMAIL } = require('../config/config');

const createResponse = () => {
  const res = {
    status: jest.fn(),
    json: jest.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe('role authorization', () => {
  it('only authorizes the configured super administrator account', () => {
    const req = {
      user: { role: ROLES.SUPER_ADMIN, email: 'other@example.com' },
    };
    const res = createResponse();
    const next = jest.fn();

    authorize(ROLES.SUPER_ADMIN)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows the configured super administrator to access its role routes', () => {
    const req = {
      user: { role: ROLES.SUPER_ADMIN, email: DASHBOARD_ADMIN_EMAIL },
    };
    const res = createResponse();
    const next = jest.fn();

    authorize(ROLES.SUPER_ADMIN)(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('allows a facility administrator with a facility assignment to access the dashboard', () => {
    const req = {
      user: { role: ROLES.FACILITY_ADMIN, facilityId: 'facility-id' },
    };
    const res = createResponse();
    const next = jest.fn();

    authorizeDashboardAdmin(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('does not grant receptionists access to clinical patient records', () => {
    const req = {
      user: { role: ROLES.RECEPTIONIST, facilityId: 'facility-id' },
    };
    const res = createResponse();
    const next = jest.fn();

    clinicalStaff(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
