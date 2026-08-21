const express = require('express');
const authController = require('../controllers/auth.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const loginLimiter = require('../middleware/loginRateLimit');
const { registerRules, loginRules, googleAuthRules } = require('../validators/auth.validator');

const router = express.Router();

/** POST /api/v1/auth/register — create account, set JWT cookies */
router.post('/register', registerRules, validate, authController.register);

/** POST /api/v1/auth/login — email+password login, rate limited */
router.post('/login', loginLimiter, loginRules, validate, authController.login);

/** POST /api/v1/auth/google — verify Google ID token server-side, set JWT cookies */
router.post('/google', googleAuthRules, validate, authController.googleAuth);

/** POST /api/v1/auth/refresh — rotate access+refresh tokens using refresh cookie */
router.post('/refresh', authController.refresh);

/** POST /api/v1/auth/logout — invalidate refresh token, clear cookies */
router.post('/logout', auth, authController.logout);

/** GET /api/v1/auth/me — current user profile (no password hash) */
router.get('/me', auth, authController.me);

module.exports = router;
