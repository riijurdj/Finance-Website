const { body } = require('express-validator');
const { RISK_APPETITES } = require('../config/constants');

const passwordRules = body('password')
  .isLength({ min: 8 }).withMessage('Minimum 8 characters')
  .matches(/[A-Z]/).withMessage('At least one uppercase letter')
  .matches(/[a-z]/).withMessage('At least one lowercase letter')
  .matches(/[0-9]/).withMessage('At least one number')
  .matches(/[@$!%*?&]/).withMessage('At least one special character (@$!%*?&)');

const registerRules = [
  body('name').isString().trim().notEmpty().withMessage('Name is required')
    .isLength({ max: 100 }).withMessage('Name too long'),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  passwordRules,
  body('riskAppetite')
    .optional()
    .isIn(RISK_APPETITES).withMessage('Invalid risk appetite'),
];

const loginRules = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const googleAuthRules = [
  body('idToken').isString().notEmpty().withMessage('idToken is required'),
];

module.exports = { registerRules, loginRules, googleAuthRules, passwordRules };
