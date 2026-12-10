require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const connectDB = require('./config/database');

// Route imports
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const patientRoutes = require('./routes/patients');
const emergencyRoutes = require('./routes/emergency');
const referralRoutes = require('./routes/referrals');
const notificationRoutes = require('./routes/notifications');
const analyticsRoutes = require('./routes/analytics');
const dashboardRoutes = require('./routes/dashboard');
const facilityRoutes = require('./routes/facilities');
const fundraisingRoutes = require('./routes/fundraising');

const app = express();

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = new Set(
  [
    process.env.CLIENT_URL || 'http://localhost:5173',
    ...(process.env.CORS_ALLOWED_ORIGINS || '').split(','),
  ]
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, !origin || allowedOrigins.has(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  })
);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Strict auth rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, message: 'Too many login attempts, please try again later.' },
});
app.use('/api/auth/', authLimiter);

// Stripe requires the exact raw payload to verify webhook signatures.
app.use('/api/fundraising/stripe/webhook', express.raw({ type: 'application/json' }));

// Body parser
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false }));

// HTTP logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    skip: (req) => req.path?.startsWith('/api/fundraising/mpesa/b2c/'),
    stream: { write: (msg) => logger.info(msg.trim()) },
  }));
}

// Health check
app.get('/health', (req, res) => {
  res.json({ success: true, message: 'AfyaLink API is running.', timestamp: new Date() });
});

app.get('/api/health', async (req, res) => {
  let connection;

  try {
    connection = await connectDB();
  } catch {
    return res.status(503).json({
      success: false,
      apiStatus: 'ok',
      databaseConnected: false,
      databaseName: 'afyalink',
      timestamp: new Date(),
    });
  }

  const database = connection.connection || mongoose.connection;
  const databaseConnected = database.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    apiStatus: 'ok',
    databaseConnected,
    databaseName: database.name || 'afyalink',
    timestamp: new Date(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/emergency', emergencyRoutes);
app.use('/api/referrals', referralRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/fundraising', fundraisingRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
