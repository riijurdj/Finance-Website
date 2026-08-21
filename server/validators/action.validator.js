const { body, param } = require('express-validator');
const { ACTION_TYPES } = require('../config/constants');

const proposeActionRules = [
  body('actionType').isIn(Object.values(ACTION_TYPES)).withMessage('Unsupported action type'),
  body('params').isObject().withMessage('params is required'),
];

const actionIdRules = [param('id').isMongoId().withMessage('Invalid action id')];

module.exports = { proposeActionRules, actionIdRules };
