const { Router } = require('express');
const { getCapabilities, sendOtp, register, login, adminLogin, refresh, logout } = require('./auth.controller');
const { validate } = require('../../middleware/validate.middleware');
const { authenticate } = require('../../middleware/auth.middleware');
const { otpRateLimit, authRateLimit } = require('../../middleware/rateLimit.middleware');
const {
  sendOtpSchema,
  registerSchema,
  verifyOtpSchema,
  adminLoginSchema,
} = require('./auth.validation');

const router = Router();

// GET /api/v1/auth/capabilities
router.get('/capabilities', getCapabilities);

// POST /api/v1/auth/send-otp
router.post('/send-otp', otpRateLimit, validate(sendOtpSchema), sendOtp);

// POST /api/v1/auth/register
router.post('/register', authRateLimit, validate(registerSchema), register);

// POST /api/v1/auth/login  (send OTP first, then login)
router.post('/login', authRateLimit, validate(verifyOtpSchema), login);

// POST /api/v1/auth/admin/login
router.post('/admin/login', authRateLimit, validate(adminLoginSchema), adminLogin);

// POST /api/v1/auth/refresh  (uses httpOnly cookie)
router.post('/refresh', refresh);

// POST /api/v1/auth/logout
router.post('/logout', authenticate, logout);

module.exports = router;
