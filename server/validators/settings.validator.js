const { body } = require('express-validator');
const { RISK_APPETITES, PERIODS, AI_PROVIDERS } = require('../config/constants');

const updateProfileRules = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty')
    .isLength({ max: 100 }).withMessage('Name too long'),
  body('riskAppetite').optional().isIn(RISK_APPETITES).withMessage('Invalid risk appetite'),
  body('selectedPeriod').optional().isIn(PERIODS).withMessage('Invalid period'),
  body('aiProvider').optional().isIn(Object.values(AI_PROVIDERS)).withMessage('Invalid AI provider'),
  body('aiAutoConfirm').optional().isBoolean().withMessage('aiAutoConfirm must be true or false'),
];

const changePasswordRules = [
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 }).withMessage('Minimum 8 characters')
    .matches(/[A-Z]/).withMessage('At least one uppercase letter')
    .matches(/[a-z]/).withMessage('At least one lowercase letter')
    .matches(/[0-9]/).withMessage('At least one number')
    .matches(/[@$!%*?&]/).withMessage('At least one special character (@$!%*?&)'),
];

const deleteAccountRules = [
  body('password').optional().isString(),
  body('confirmation').equals('DELETE').withMessage('Type DELETE to confirm'),
];

const wipeDataRules = [
  body('password').optional().isString(),
  body('confirmation').equals('WIPE').withMessage('Type WIPE to confirm'),
];

module.exports = { updateProfileRules, changePasswordRules, deleteAccountRules, wipeDataRules };
