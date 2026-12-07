/**
 * AfyaLink Database Seed Script
 * Creates initial admin + demo users
 * Run: node src/utils/seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const users = [
  {
    fullName: 'Faida Kulimushi',
    email: 'faidakulimushi431@gmail.com',
    password: '123',
    role: 'super_admin',
  },
  {
    fullName: 'System Administrator',
    email: 'admin@afyalink.com',
    password: '123',
    role: 'admin',
  },
  {
    fullName: 'Dr. James Ochieng',
    email: 'doctor@afyalink.com',
    password: '123',
    role: 'healthcare_worker',
  },
  {
    fullName: 'Amina Hassan (CHW)',
    email: 'chw@afyalink.com',
    password: '123',
    role: 'community_health_worker',
  },
  {
    fullName: 'Test Refugee',
    email: 'refugee@afyalink.com',
    password: '123',
    role: 'refugee',
  },
];

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    for (const userData of users) {
      const existing = await User.findOne({ email: userData.email });
      if (existing) {
        console.log(`  [SKIP] ${userData.email} already exists`);
        continue;
      }
      await User.create(userData);
      console.log(`  [OK]   ${userData.email} (${userData.role}) created`);
    }

    console.log('\nSeeding complete!');
    console.log('Login with any of the above emails and password: 123');
  } catch (err) {
    console.error('Seed error:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

seed();
