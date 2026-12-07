jest.mock('../models/Notification');
jest.mock('../models/User');
jest.mock('../utils/logger');

const Notification = require('../models/Notification');
const User = require('../models/User');
const { notifyHealthcareWorkers, notifyFacilityRoles } = require('./notificationService');
const { ROLES, DASHBOARD_ADMIN_EMAIL, NOTIFICATION_TYPES } = require('../config/config');

describe('notification service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sends emergency alerts to relevant active clinical staff without putting patient details in the message', async () => {
    const facilityId = '507f191e810c19729de860ea';
    const recipientId = '507f191e810c19729de860eb';
    User.find.mockReturnValue({
      select: jest.fn().mockResolvedValue([{ _id: { toString: () => recipientId } }]),
    });
    Notification.insertMany.mockResolvedValue([]);

    await notifyHealthcareWorkers({
      _id: '507f191e810c19729de860ec',
      facilityId,
      priorityLevel: 'critical',
      patient: { fullName: 'Private Patient' },
    });

    expect(User.find).toHaveBeenCalledWith(expect.objectContaining({
      isActive: true,
      $or: expect.arrayContaining([
        { role: ROLES.SUPER_ADMIN, email: DASHBOARD_ADMIN_EMAIL },
        expect.objectContaining({
          facilityId,
          role: { $in: expect.arrayContaining([ROLES.DOCTOR, ROLES.NURSE, ROLES.FACILITY_ADMIN]) },
        }),
      ]),
    }));
    expect(Notification.insertMany).toHaveBeenCalledWith([
      expect.objectContaining({
        facilityId,
        recipient: recipientId,
        type: NOTIFICATION_TYPES.MEDICAL_ALERT,
        message: '[CRITICAL] A new medical emergency requires attention.',
        relatedModel: 'EmergencyCase',
      }),
    ]);
    expect(Notification.insertMany.mock.calls[0][0][0].message).not.toContain('Private Patient');
  });

  it('can restrict a facility event to administrators only', async () => {
    const facilityId = '507f191e810c19729de860ea';
    User.find.mockReturnValue({ select: jest.fn().mockResolvedValue([]) });

    await notifyFacilityRoles({
      facilityId,
      roles: [ROLES.FACILITY_ADMIN],
      message: 'A fundraising donation was confirmed.',
      type: NOTIFICATION_TYPES.DONATION,
    });

    expect(User.find).toHaveBeenCalledWith(expect.objectContaining({
      $or: expect.arrayContaining([
        expect.objectContaining({ facilityId, role: { $in: [ROLES.FACILITY_ADMIN] } }),
      ]),
    }));
    expect(Notification.insertMany).not.toHaveBeenCalled();
  });
});
