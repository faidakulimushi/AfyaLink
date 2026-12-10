const mockConnectDB = jest.fn();
const mockUser = {
  findOne: jest.fn(),
  create: jest.fn(),
};
const mockMongoose = {
  disconnect: jest.fn(),
};

jest.mock('../src/config/database', () => mockConnectDB);
jest.mock('../src/models/User', () => mockUser);
jest.mock('mongoose', () => mockMongoose);

const { main, run } = require('./bootstrap-admin');

describe('administrator bootstrap', () => {
  const originalEmail = process.env.DASHBOARD_ADMIN_EMAIL;
  const originalPassword = process.env.DASHBOARD_ADMIN_PASSWORD;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.DASHBOARD_ADMIN_EMAIL = 'admin@example.com';
    process.env.DASHBOARD_ADMIN_PASSWORD = '  exact-password  ';
    mockConnectDB.mockResolvedValue(undefined);
  });

  afterAll(() => {
    if (originalEmail === undefined) {
      delete process.env.DASHBOARD_ADMIN_EMAIL;
    } else {
      process.env.DASHBOARD_ADMIN_EMAIL = originalEmail;
    }
    if (originalPassword === undefined) {
      delete process.env.DASHBOARD_ADMIN_PASSWORD;
    } else {
      process.env.DASHBOARD_ADMIN_PASSWORD = originalPassword;
    }
  });

  it('preserves the configured password exactly when creating an administrator', async () => {
    mockUser.findOne
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    mockUser.create.mockResolvedValue({ _id: 'admin-id' });

    await main();

    expect(mockUser.create).toHaveBeenCalledWith({
      fullName: 'AfyaLink Administrator',
      email: 'admin@example.com',
      password: '  exact-password  ',
      role: 'super_admin',
      facilityId: null,
    });
  });

  it('rejects a password that is only whitespace', async () => {
    process.env.DASHBOARD_ADMIN_PASSWORD = '            ';

    await expect(main()).rejects.toThrow(
      'DASHBOARD_ADMIN_PASSWORD must be at least 12 characters.'
    );
    expect(mockConnectDB).not.toHaveBeenCalled();
  });

  it('stops when the configured email belongs to a non-administrator', async () => {
    mockUser.findOne.mockResolvedValueOnce({
      role: 'refugee',
    });

    await expect(main()).rejects.toThrow(
      'Configured administrator email belongs to a non-administrator account.'
    );
    expect(mockUser.create).not.toHaveBeenCalled();
  });

  it('does not change an existing administrator account', async () => {
    mockUser.findOne.mockResolvedValueOnce({
      role: 'super_admin',
    });

    await main();

    expect(mockUser.create).not.toHaveBeenCalled();
  });

  it('awaits MongoDB disconnection after a bootstrap run', async () => {
    mockUser.findOne.mockResolvedValueOnce({
      role: 'super_admin',
    });
    mockMongoose.disconnect.mockResolvedValue(undefined);

    await run();

    expect(mockMongoose.disconnect).toHaveBeenCalledTimes(1);
  });
});
