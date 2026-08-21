const { body, param } = require('express-validator');

const connectGmailRules = [
  body('code').isString().trim().notEmpty().withMessage('Authorization code is required'),
];

const candidateIdRules = [param('id').isMongoId().withMessage('Invalid candidate id')];

module.exports = { connectGmailRules, candidateIdRules };
