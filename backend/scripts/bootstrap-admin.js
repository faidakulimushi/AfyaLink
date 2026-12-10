require('dotenv').config();

const mongoose = require('mongoose');
const connectDB = require('../src/config/database');
const User = require('../src/models/User');

const getRequiredEnvironmentValue = (name, trimValue = true) => {
  const value = process.env[name];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${name} is required.`);
  }
  const result = trimValue ? value.trim() : value;
  if (result.length === 0) {
    throw new Error(`${name} is required.`);
  }
  return result;
};

const main = async () => {
  const email = getRequiredEnvironmentValue('DASHBOARD_ADMIN_EMAIL').toLowerCase();
  const password = getRequiredEnvironmentValue('DASHBOARD_ADMIN_PASSWORD', false);

  if (password.trim().length < 12) {
    throw new Error('DASHBOARD_ADMIN_PASSWORD must be at least 12 characters.');
  }

  await connectDB();

  const existingEmailUser = await User.findOne({ email });
  if (existingEmailUser) {
    if (!['super_admin', 'admin'].includes(existingEmailUser.role)) {
      throw new Error(
        'Configured administrator email belongs to a non-administrator account.'
      );
    }
    console.log('Administrator account already exists for the configured email; no changes made.');
    return;
  }

  const existingAdministrator = await User.findOne({
    role: { $in: ['super_admin', 'admin'] },
  });
  if (existingAdministrator) {
    throw new Error('An administrator account already exists under a different email.');
  }

  await User.create({
    fullName: 'AfyaLink Administrator',
    email,
    password,
    role: 'super_admin',
    facilityId: null,
  });

  console.log('Created the single administrator account for the configured email.');
};

const run = async () => {
  try {
    await main();
  } catch (error) {
    console.error(`Administrator bootstrap failed: ${error.name}`);
    process.exitCode = 1;
  } finally {
    try {
      await mongoose.disconnect();
    } catch (error) {
      console.error(`MongoDB disconnection failed: ${error.name}`);
      process.exitCode = 1;
    }
  }
};

if (require.main === module) {
  run();
}

module.exports = { main, run };
