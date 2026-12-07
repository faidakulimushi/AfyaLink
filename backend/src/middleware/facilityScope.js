const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const { ROLES } = require('../config/config');

const attachFacilityScope = async (req, res, next) => {
  const requestedIds = [req.query.facilityId, req.body?.facilityId]
    .filter(Boolean)
    .map(String);

  if (new Set(requestedIds).size > 1) {
    return res.status(400).json({
      success: false,
      message: 'Conflicting facility IDs were provided.',
    });
  }

  const requestedId = requestedIds[0] || null;
  if (requestedId && !mongoose.isValidObjectId(requestedId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid facility ID is required.',
    });
  }

  if (req.user.role === ROLES.SUPER_ADMIN) {
    req.facilityId = requestedId;
    req.facilityFilter = requestedId ? { facilityId: requestedId } : {};
    return next();
  }

  if (!req.user.facilityId) {
    return res.status(403).json({
      success: false,
      message: 'Your account is not assigned to a facility.',
    });
  }

  const userFacilityId = req.user.facilityId.toString();
  if (requestedId && requestedId !== userFacilityId) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to access this facility.',
    });
  }

  try {
    const facility = await Facility.findById(userFacilityId).select('status');
    if (!facility || facility.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Your assigned facility is not active.',
      });
    }

    req.facilityId = userFacilityId;
    req.facilityFilter = { facilityId: userFacilityId };
    next();
  } catch (error) {
    next(error);
  }
};

const getWriteFacilityId = async (req) => {
  if (req.facilityId) return req.facilityId;
  if (req.user.role !== ROLES.SUPER_ADMIN) return req.user.facilityId || null;

  const defaultFacility = await Facility.findOne({ isDefault: true, status: 'active' }).select('_id');
  return defaultFacility?._id || null;
};

module.exports = { attachFacilityScope, getWriteFacilityId };
