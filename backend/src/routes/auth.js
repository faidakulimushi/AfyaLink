const express = require('express');
const { register, login, getMe, logout } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authValidators } = require('../utils/validators');

const router = express.Router();

router.post('/register', authValidators.register, register);
router.post('/login', authValidators.login, login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);

module.exports = router;
