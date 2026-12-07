require('dotenv').config();
const mongoose = require('mongoose');
const Facility = require('../src/models/Facility');
const User = require('../src/models/User');
const Patient = require('../src/models/Patient');
const EmergencyCase = require('../src/models/EmergencyCase');
const Referral = require('../src/models/Referral');
const Notification = require('../src/models/Notification');
const { DASHBOARD_ADMIN_EMAIL, ROLES } = require('../src/config/config');

const INITIAL_FACILITY = {
  name: 'AfyaLink Main Facility',
  code: 'AFYA-MAIN',
  type: 'clinic',
  location: 'Nairobi, Nairobi County, Kenya',
  physicalAddress: 'AfyaLink Main Facility, Nairobi, Kenya. Address placeholder.',
  status: 'active',
  isDefault: true,
};

const assignUnassignedRecords = async (Model, facilityId) => {
  const result = await Model.updateMany(
    { $or: [{ facilityId: { $exists: false } }, { facilityId: null }] },
    { $set: { facilityId } }
  );
  return result.modifiedCount;
};

const migrate = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const mainAdmin = await User.findOne({ email: DASHBOARD_ADMIN_EMAIL });
    if (!mainAdmin) {
      throw new Error(`Main administrator account ${DASHBOARD_ADMIN_EMAIL} was not found.`);
    }

    const facility = await Facility.findOneAndUpdate(
      { code: INITIAL_FACILITY.code },
      { $setOnInsert: INITIAL_FACILITY },
      { new: true, upsert: true, runValidators: true }
    );

    await User.updateMany(
      { role: ROLES.ADMIN, email: { $ne: DASHBOARD_ADMIN_EMAIL } },
      { $set: { role: ROLES.FACILITY_ADMIN } }
    );
    await User.updateOne(
      { _id: mainAdmin._id },
      { $set: { role: ROLES.SUPER_ADMIN }, $unset: { facilityId: 1 } }
    );

    const userAssignments = await User.updateMany(
      {
        role: { $ne: ROLES.SUPER_ADMIN },
        $or: [{ facilityId: { $exists: false } }, { facilityId: null }],
      },
      { $set: { facilityId: facility._id } }
    );
    const assigned = {
      users: userAssignments.modifiedCount,
      patients: await assignUnassignedRecords(Patient, facility._id),
      emergencyCases: await assignUnassignedRecords(EmergencyCase, facility._id),
      referrals: await assignUnassignedRecords(Referral, facility._id),
      notifications: await assignUnassignedRecords(Notification, facility._id),
    };

    const facilityAdministrator = await User.findOne({
      facilityId: facility._id,
      role: ROLES.FACILITY_ADMIN,
      isActive: true,
    }).sort({ createdAt: 1 });
    if (facilityAdministrator && !facility.administrator) {
      facility.administrator = facilityAdministrator._id;
      await facility.save();
    }

    console.log(JSON.stringify({
      facility: { id: facility._id, name: facility.name, type: facility.type },
      mainAdminRole: ROLES.SUPER_ADMIN,
      facilityAdministrator: facility.administrator || null,
      assigned,
    }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
};

migrate().catch((error) => {
  console.error('Facility migration failed:', error.message);
  process.exitCode = 1;
});
