const { body, param, query, validationResult } = require('express-validator');

/**
 * Middleware to check validation results
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

const authValidators = {
  register: [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('email').trim().isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password')
      .isLength({ min: 3 })
      .withMessage('Password must be at least 3 characters'),
    body('role').optional().equals('refugee').withMessage('Public registrations can only create refugee accounts'),
    validate,
  ],
  login: [
    body('email').trim().isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 3 }).withMessage('Password must be at least 3 characters'),
    validate,
  ],
};

const patientValidators = {
  create: [
    body('fullName').trim().notEmpty().withMessage('Full name is required'),
    body('age').isInt({ min: 0, max: 150 }).withMessage('Valid age required'),
    body('gender').isIn(['male', 'female', 'other']).withMessage('Valid gender required'),
    body('campLocation').trim().notEmpty().withMessage('Camp location is required'),
    validate,
  ],
  createClinicalVisit: [
    body('symptoms')
      .trim()
      .notEmpty()
      .withMessage('Symptoms or reason for visit is required')
      .isLength({ max: 2000 })
      .withMessage('Symptoms cannot exceed 2000 characters'),
    body('eventType')
      .optional()
      .isIn([
        'clinical_visit',
        'diagnosis',
        'treatment',
        'medication',
        'medical_review',
        'lab_result',
        'admission',
        'discharge',
        'staff_note',
      ])
      .withMessage('Choose a valid clinical event type'),
    body('occurredAt')
      .optional()
      .isISO8601({ strict: true, strictSeparator: true })
      .withMessage('Enter a valid treatment date and time'),
    body('careStatus')
      .optional()
      .isIn(['ongoing', 'completed'])
      .withMessage('Care status must be ongoing or completed'),
    body('pendingTasks')
      .optional()
      .isArray({ max: 20 })
      .withMessage('Pending tasks must be a list of no more than 20 items'),
    body('pendingTasks.*')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 1, max: 500 })
      .withMessage('Each pending task must contain 1 to 500 characters'),
    body('diagnosis').optional({ checkFalsy: true }).isString().trim().isLength({ max: 1000 }),
    body('vitals').optional().isObject().withMessage('Vitals must be an object'),
    body('vitals.temperatureC').optional({ checkFalsy: true }).isFloat({ min: 25, max: 45 }),
    body('vitals.bloodPressureSystolic').optional({ checkFalsy: true }).isFloat({ min: 0, max: 300 }),
    body('vitals.bloodPressureDiastolic').optional({ checkFalsy: true }).isFloat({ min: 0, max: 300 }),
    body('vitals.heartRateBpm').optional({ checkFalsy: true }).isFloat({ min: 0, max: 300 }),
    body('vitals.respiratoryRate').optional({ checkFalsy: true }).isFloat({ min: 0, max: 120 }),
    body('vitals.oxygenSaturationPercent').optional({ checkFalsy: true }).isFloat({ min: 0, max: 100 }),
    body('vitals.weightKg').optional({ checkFalsy: true }).isFloat({ min: 0, max: 500 }),
    body('allergies').optional({ checkFalsy: true }).isString().trim().isLength({ max: 2000 }),
    body('medicalHistory').optional({ checkFalsy: true }).isString().trim().isLength({ max: 3000 }),
    body('testsAndResults').optional({ checkFalsy: true }).isString().trim().isLength({ max: 4000 }),
    body('medication').optional({ checkFalsy: true }).isString().trim().isLength({ max: 3000 }),
    body('treatment').optional({ checkFalsy: true }).isString().trim().isLength({ max: 4000 }),
    body('followUpPlan').optional({ checkFalsy: true }).isString().trim().isLength({ max: 2000 }),
    validate,
  ],
  search: [
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('condition').optional().isString().trim().isLength({ max: 200 }),
    query('from').optional().isISO8601({ strict: true, strictSeparator: true }),
    query('to').optional().isISO8601({ strict: true, strictSeparator: true }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
    validate,
  ],
};

const handoverValidators = {
  create: [
    body('incomingStaff').isMongoId().withMessage('Choose an incoming clinical staff member'),
    body('shiftStartedAt').isISO8601().withMessage('Enter the shift start date and time'),
    body('shiftEndedAt').isISO8601().withMessage('Enter the shift end date and time'),
    body('notes')
      .trim()
      .notEmpty()
      .withMessage('Handover notes are required')
      .isLength({ max: 4000 })
      .withMessage('Handover notes cannot exceed 4000 characters'),
    body('pendingTasks')
      .optional()
      .isArray({ max: 20 })
      .withMessage('Pending tasks must be a list of no more than 20 items'),
    body('pendingTasks.*')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 1, max: 500 })
      .withMessage('Each pending task must contain 1 to 500 characters'),
    validate,
  ],
};

const emergencyValidators = {
  create: [
    body('patient').isMongoId().withMessage('Valid patient ID required'),
    body('symptoms').trim().notEmpty().withMessage('Symptoms are required'),
    body('priorityLevel')
      .isIn(['critical', 'high', 'medium', 'low'])
      .withMessage('Valid priority level required'),
    validate,
  ],
  updateStatus: [
    body('status')
      .isIn(['reported', 'under_review', 'receiving_treatment', 'referred', 'completed'])
      .withMessage('Valid status required'),
    validate,
  ],
};

const referralValidators = {
  create: [
    body('patient').isMongoId().withMessage('Valid patient ID required'),
    body('destinationFacility').trim().notEmpty().withMessage('Destination facility is required'),
    body('referralDate').isISO8601().withMessage('Valid referral date required'),
    validate,
  ],
};

module.exports = {
  validate,
  authValidators,
  patientValidators,
  handoverValidators,
  emergencyValidators,
  referralValidators,
};
