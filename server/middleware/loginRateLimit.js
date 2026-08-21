const rateLimit = require('express-rate-limit');
const { RATE_LIMITS, ERROR_CODES } = require('../config/constants');

const loginLimiter = rateLimit({
  windowMs: RATE_LIMITS.AUTH_WINDOW_MS,
  max: RATE_LIMITS.AUTH_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // only count failed attempts
  message: {
    success: false,
    error: {
      code: ERROR_CODES.TOO_MANY_REQUESTS,
      message: 'Too many login attempts. Try again in 15 minutes.',
      statusCode: 429,
    },
  },
});

module.exports = loginLimiter;
