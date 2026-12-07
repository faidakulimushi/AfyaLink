const mongoose = require('mongoose');
const User = require('../models/User');
const Facility = require('../models/Facility');
const { ROLES } = require('../config/config');

const FACILITY_STAFF_ROLES = [
  ROLES.FACILITY_ADMIN,
  ROLES.DOCTOR,
  ROLES.NURSE,
  ROLES.PHARMACIST,
  ROLES.RECEPTIONIST,
  ROLES.LABORATORY_TECHNICIAN,
  ROLES.COMMUNITY_HEALTH_WORKER,
  ROLES.HEALTHCARE_WORKER,
];

const isFacilityStaffManager = (user) => user.role === ROLES.FACILITY_ADMIN;

// @desc   Get all users
// @route  GET /api/users
// @access Super Admin, Facility Admin
const getAllUsers = async (req, res, next) => {
  try {
    const { role, isActive, page = 1, limit = 20 } = req.query;
    const filter = { ...req.facilityFilter };
    if (role) filter.role = role;
    else filter.role = { $nin: [ROLES.REFUGEE, ROLES.SUPER_ADMIN] };
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (currentPage - 1) * pageSize;
    const total = await User.countDocuments(filter);
    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .populate('facilityId', 'name code type');

    res.json({
      success: true,
      total,
      page: currentPage,
      pages: Math.ceil(total / pageSize),
      users,
    });
  } catch (error) {
    next(error);
  }
};

// @desc   Get single user
// @route  GET /api/users/:id
// @access Super Admin, Facility Admin
const getUserById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
    }

    const user = await User.findOne({
      _id: req.params.id,
      ...req.facilityFilter,
    }).populate('facilityId', 'name code type');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

// @desc   Create facility staff account
// @route  POST /api/users
// @access Super Admin, Facility Admin
const createUser = async (req, res, next) => {
  try {
    const { fullName, email, password, role } = req.body;
    if (!FACILITY_STAFF_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'A valid facility staff role is required.' });
    }
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Staff passwords must be at least 8 characters.' });
    }
    if (isFacilityStaffManager(req.user) && role === ROLES.FACILITY_ADMIN) {
      return res.status(403).json({
        success: false,
        message: 'Facility administrators cannot create other facility administrators.',
      });
    }

    const facilityId = req.facilityId;
    if (!facilityId) {
      return res.status(400).json({ success: false, message: 'A facility must be selected.' });
    }

    const facility = await Facility.findOne({ _id: facilityId, status: 'active' });
    if (!facility) {
      return res.status(404).json({ success: false, message: 'Active facility not found.' });
    }

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const existingEmail = await User.findOne({ email: normalizedEmail }).select('_id');
    if (existingEmail) {
      return res.status(409).json({ success: false, message: 'Email is already registered.' });
    }

    if (role === ROLES.FACILITY_ADMIN && facility.administrator) {
      const currentAdministrator = await User.findById(facility.administrator).select('isActive');
      if (currentAdministrator?.isActive) {
        return res.status(409).json({ success: false, message: 'This facility already has an administrator.' });
      }
    }

    const user = await User.create({
      fullName,
      email: normalizedEmail,
      password,
      role,
      facilityId,
    });
    if (role === ROLES.FACILITY_ADMIN) {
      facility.administrator = user._id;
      await facility.save();
    }

    res.status(201).json({ success: true, message: 'Staff account created.', user });
  } catch (error) {
    next(error);
  }
};

// @desc   Update user
// @route  PUT /api/users/:id
// @access Super Admin, Facility Admin
const updateUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
    }

    const user = await User.findOne({ _id: req.params.id, ...req.facilityFilter });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'The main administrator account cannot be changed here.' });
    }
    if (isFacilityStaffManager(req.user) && !FACILITY_STAFF_ROLES.includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Facility administrators can only manage facility staff.' });
    }
    if (isFacilityStaffManager(req.user) && user.role === ROLES.FACILITY_ADMIN) {
      return res.status(403).json({ success: false, message: 'Facility administrators cannot manage another facility administrator.' });
    }

    const { fullName, role, isActive } = req.body;
    const previousRole = user.role;
    const previousFacilityId = user.facilityId?.toString() || '';
    if (
      user._id.equals(req.user._id) &&
      (role !== undefined || isActive === false)
    ) {
      return res.status(403).json({ success: false, message: 'You cannot change your own staff role or deactivate your account.' });
    }
    if (role === ROLES.SUPER_ADMIN) {
      return res.status(403).json({ success: false, message: 'Super administrator access cannot be assigned here.' });
    }
    if (role !== undefined && !FACILITY_STAFF_ROLES.includes(role) && role !== ROLES.REFUGEE) {
      return res.status(400).json({ success: false, message: 'A valid user role is required.' });
    }
    if (isFacilityStaffManager(req.user) && role && !FACILITY_STAFF_ROLES.slice(1).includes(role)) {
      return res.status(403).json({ success: false, message: 'You cannot assign that staff role.' });
    }
    const nextRole = role === undefined ? previousRole : role;
    const nextFacilityId = user.facilityId?.toString() || '';
    const facilityAssignmentChanged = previousFacilityId !== nextFacilityId;

    if (
      previousRole === ROLES.FACILITY_ADMIN &&
      (nextRole !== ROLES.FACILITY_ADMIN || facilityAssignmentChanged || isActive === false)
    ) {
      await Facility.updateOne(
        { _id: previousFacilityId, administrator: user._id },
        { $unset: { administrator: 1 } }
      );
    }

    if (
      nextRole === ROLES.FACILITY_ADMIN &&
      isActive !== false &&
      (
        previousRole !== ROLES.FACILITY_ADMIN ||
        facilityAssignmentChanged ||
        isActive === true
      )
    ) {
      const facility = await Facility.findOne({ _id: user.facilityId, status: 'active' });
      if (!facility) {
        return res.status(404).json({ success: false, message: 'Active facility not found.' });
      }
      if (facility.administrator && !facility.administrator.equals(user._id)) {
        const currentAdministrator = await User.findById(facility.administrator).select('isActive');
        if (currentAdministrator?.isActive) {
          return res.status(409).json({ success: false, message: 'This facility already has an administrator.' });
        }
      }
      facility.administrator = user._id;
      await facility.save();
    }

    if (fullName !== undefined) user.fullName = fullName;
    if (role !== undefined) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();

    res.json({ success: true, message: 'User updated.', user });
  } catch (error) {
    next(error);
  }
};

// @desc   Delete user (soft delete)
// @route  DELETE /api/users/:id
// @access Super Admin, Facility Admin
const deleteUser = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
    }

    const user = await User.findOne({ _id: req.params.id, ...req.facilityFilter });
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === ROLES.SUPER_ADMIN || user._id.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'This account cannot be deactivated.' });
    }
    if (isFacilityStaffManager(req.user) && !FACILITY_STAFF_ROLES.includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Facility administrators can only manage facility staff.' });
    }
    if (isFacilityStaffManager(req.user) && user.role === ROLES.FACILITY_ADMIN) {
      return res.status(403).json({ success: false, message: 'Facility administrators cannot deactivate another facility administrator.' });
    }
    if (user.role === ROLES.FACILITY_ADMIN) {
      await Facility.updateOne(
        { _id: user.facilityId, administrator: user._id },
        { $unset: { administrator: 1 } }
      );
    }
    user.isActive = false;
    await user.save();
    res.json({ success: true, message: 'User deactivated.' });
  } catch (error) {
    next(error);
  }
};

// @desc   Update own profile
// @route  PUT /api/users/profile
// @access Private
const updateProfile = async (req, res, next) => {
  try {
    const allowedFields = ['fullName'];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    if (req.body.password) {
      const user = await User.findById(req.user._id);
      user.password = req.body.password;
      await user.save();
    }

    const updatedUser = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, message: 'Profile updated.', user: updatedUser });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  updateProfile,
};
