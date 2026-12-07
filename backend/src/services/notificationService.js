const Notification = require('../models/Notification');
const User = require('../models/User');
const { ROLES, DASHBOARD_ADMIN_EMAIL, NOTIFICATION_TYPES } = require('../config/config');
const logger = require('../utils/logger');

const CLINICAL_AND_ADMIN_ROLES = [
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.HEALTHCARE_WORKER,
  ROLES.COMMUNITY_HEALTH_WORKER,
];

const notifyFacilityRoles = async ({
  facilityId,
  roles = CLINICAL_AND_ADMIN_ROLES,
  message,
  type = NOTIFICATION_TYPES.GENERAL,
  relatedId,
  relatedModel,
}) => {
  try {
    if (!facilityId) {
      throw new Error('A facility is required to send facility notifications.');
    }

    const recipients = await User.find({
      isActive: true,
      $or: [
        { role: ROLES.SUPER_ADMIN, email: DASHBOARD_ADMIN_EMAIL },
        { facilityId, role: { $in: roles.filter((role) => role !== ROLES.SUPER_ADMIN) } },
      ],
    }).select('_id');
    const uniqueRecipients = [...new Set(recipients.map((user) => user._id.toString()))];
    if (!uniqueRecipients.length) return;

    await Notification.insertMany(uniqueRecipients.map((recipient) => ({
      facilityId,
      recipient,
      message,
      type,
      relatedId,
      relatedModel,
    })));
  } catch (error) {
    logger.error(`Failed to send facility notifications: ${error.message}`);
  }
};

const notifyUsers = async ({
  facilityId,
  recipientIds,
  message,
  type = NOTIFICATION_TYPES.GENERAL,
  relatedId,
  relatedModel,
}) => {
  try {
    const uniqueIds = [...new Set((recipientIds || []).map(String))];
    if (!facilityId || !uniqueIds.length) return;

    const recipients = await User.find({
      _id: { $in: uniqueIds },
      isActive: true,
      $or: [
        { role: ROLES.SUPER_ADMIN, email: DASHBOARD_ADMIN_EMAIL },
        { facilityId, role: { $in: CLINICAL_AND_ADMIN_ROLES } },
      ],
    }).select('_id');
    if (!recipients.length) return;

    await Notification.insertMany(recipients.map((user) => ({
      facilityId,
      recipient: user._id,
      message,
      type,
      relatedId,
      relatedModel,
    })));
  } catch (error) {
    logger.error(`Failed to send user notifications: ${error.message}`);
  }
};

/**
 * Notify all healthcare workers and admins about a new emergency case.
 */
const notifyHealthcareWorkers = async (emergencyCase) => {
  const priority = emergencyCase.priorityLevel?.toUpperCase() || 'UNKNOWN';
  await notifyFacilityRoles({
    facilityId: emergencyCase.facilityId,
    message: `[${priority}] A new medical emergency requires attention.`,
    type: NOTIFICATION_TYPES.MEDICAL_ALERT,
    relatedId: emergencyCase._id,
    relatedModel: 'EmergencyCase',
  });
};

/**
 * Notify a specific user.
 */
const notifyUser = async ({ recipientId, message, type, relatedId, relatedModel, facilityId }) => {
  try {
    await Notification.create({
      facilityId,
      recipient: recipientId,
      message,
      type,
      relatedId,
      relatedModel,
    });
  } catch (error) {
    logger.error(`Failed to send notification: ${error.message}`);
  }
};

module.exports = {
  notifyHealthcareWorkers,
  notifyFacilityRoles,
  notifyUsers,
  notifyUser,
};
