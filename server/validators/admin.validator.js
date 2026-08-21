const { param, body } = require('express-validator');

const setupRules = [
  body('token').isString().trim().isLength({ min: 1 }).withMessage('token is required'),
];

const userIdParamRules = [param('id').isMongoId().withMessage('Invalid user id')];

const setFeatureFlagRules = [
  param('key').isString().trim().isLength({ min: 1, max: 100 }),
  body('enabled').isBoolean().withMessage('enabled must be a boolean'),
  body('description').optional().isString().trim().isLength({ max: 200 }),
];

module.exports = { setupRules, userIdParamRules, setFeatureFlagRules };
