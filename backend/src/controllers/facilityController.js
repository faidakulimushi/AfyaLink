const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const { ROLES } = require('../config/config');

const getFacilities = async (req, res, next) => {
  try {
    const filter = req.facilityId ? { _id: req.facilityId } : {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;

    const facilities = await Facility.find(filter)
      .sort({ name: 1 })
      .lean();

    res.json({ success: true, facilities });
  } catch (error) {
    next(error);
  }
};

const getFacilityById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid facility ID is required.' });
    }

    if (
      req.user.role !== ROLES.SUPER_ADMIN &&
      (!req.user.facilityId || req.user.facilityId.toString() !== req.params.id)
    ) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }

    const facility = await Facility.findById(req.params.id).lean();
    if (!facility) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }
    if (req.user.role !== ROLES.SUPER_ADMIN && facility.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Your assigned facility is not active.' });
    }

    res.json({ success: true, facility });
  } catch (error) {
    next(error);
  }
};

const createFacility = async (req, res, next) => {
  try {
    const { name, code, type, location, physicalAddress, contactNumber, email } = req.body;
    const facility = await Facility.create({
      name,
      code,
      type,
      location,
      physicalAddress,
      contactNumber,
      email,
    });

    res.status(201).json({ success: true, message: 'Facility created.', facility });
  } catch (error) {
    next(error);
  }
};

const updateFacility = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid facility ID is required.' });
    }

    const isMainAdmin = req.user.role === ROLES.SUPER_ADMIN;
    if (!isMainAdmin && req.facilityId !== req.params.id) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }

    const editableFields = [
      'name',
      'type',
      'location',
      'physicalAddress',
      'contactNumber',
      'email',
    ];
    const updates = {};
    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const facility = await Facility.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!facility) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }

    res.json({ success: true, message: 'Facility updated.', facility });
  } catch (error) {
    next(error);
  }
};

const updateFacilityStatus = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid facility ID is required.' });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid facility ID is required.' });
    }
    if (!['active', 'suspended', 'deactivated'].includes(req.body.status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active, suspended, or deactivated.',
      });
    }

    const currentFacility = await Facility.findById(req.params.id).select('isDefault');
    if (!currentFacility) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }
    if (currentFacility.isDefault && req.body.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'The default facility must remain active while it is used for public registration.',
      });
    }

    const facility = await Facility.findByIdAndUpdate(req.params.id, { status: req.body.status }, {
      new: true,
      runValidators: true,
    });
    if (!facility) {
      return res.status(404).json({ success: false, message: 'Facility not found.' });
    }

    res.json({ success: true, message: 'Facility status updated.', facility });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getFacilities,
  getFacilityById,
  createFacility,
  updateFacility,
  updateFacilityStatus,
};
