const rateLimit = require('express-rate-limit');

const globalRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests', statusCode: 429 } },
});

const authRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many auth attempts', statusCode: 429 } },
});

const otpRateLimit = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'AUTH_OTP_RATE_LIMIT', message: 'Too many OTP requests. Please wait a minute.', statusCode: 429 } },
});

module.exports = { globalRateLimit, authRateLimit, otpRateLimit };
