const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const { ROLES } = require('../config/config');

const getNotificationFilter = (req) => {
  const filter = { recipient: req.user._id };
  if (req.user.role === ROLES.SUPER_ADMIN && req.query.facilityId) {
    filter.facilityId = req.query.facilityId;
  }
  return filter;
};

const validateFacilityId = (req, res) => {
  if (
    req.user.role === ROLES.SUPER_ADMIN &&
    req.query.facilityId &&
    !mongoose.isValidObjectId(req.query.facilityId)
  ) {
    res.status(400).json({ success: false, message: 'A valid facility ID is required.' });
    return false;
  }
  return true;
};

const getMyNotifications = async (req, res, next) => {
  try {
    if (!validateFacilityId(req, res)) return;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({
        success: false,
        message: 'Page must be positive and limit must be between 1 and 100.',
      });
    }
    if (req.query.isRead !== undefined && !['true', 'false'].includes(req.query.isRead)) {
      return res.status(400).json({
        success: false,
        message: 'isRead must be either true or false.',
      });
    }

    const filter = getNotificationFilter(req);
    if (req.query.isRead !== undefined) filter.isRead = req.query.isRead === 'true';
    const [total, notifications, unreadCount] = await Promise.all([
      Notification.countDocuments(filter),
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Notification.countDocuments({ ...getNotificationFilter(req), isRead: false }),
    ]);

    res.json({
      success: true,
      total,
      unreadCount,
      page,
      pages: Math.ceil(total / limit),
      notifications,
    });
  } catch (error) {
    next(error);
  }
};

const markAsRead = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid notification ID is required.' });
    }
    const isRead = req.body?.isRead === undefined ? true : req.body.isRead;
    if (typeof isRead !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isRead must be a boolean.' });
    }
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...getNotificationFilter(req) },
      { $set: { isRead } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, notification });
  } catch (error) {
    next(error);
  }
};

const markAllAsRead = async (req, res, next) => {
  try {
    if (!validateFacilityId(req, res)) return;
    const result = await Notification.updateMany(
      { ...getNotificationFilter(req), isRead: false },
      { $set: { isRead: true } }
    );
    res.json({
      success: true,
      message: 'All notifications marked as read.',
      modifiedCount: result.modifiedCount || 0,
    });
  } catch (error) {
    next(error);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid notification ID is required.' });
    }
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      ...getNotificationFilter(req),
    });
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, message: 'Notification deleted.' });
  } catch (error) {
    next(error);
  }
};

const clearReadNotifications = async (req, res, next) => {
  try {
    if (!validateFacilityId(req, res)) return;
    const result = await Notification.deleteMany({
      ...getNotificationFilter(req),
      isRead: true,
    });
    res.json({
      success: true,
      message: 'Read notifications cleared.',
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearReadNotifications,
};
