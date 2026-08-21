const { body, param } = require('express-validator');

const addLiabilityRules = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('type').isIn(['credit_card', 'personal_loan', 'emi', 'other']).withMessage('Invalid liability type'),
  body('balance').isFloat({ min: 0 }).withMessage('Balance must be zero or positive'),
  body('minimumPayment').optional().isFloat({ min: 0 }),
];

const updateLiabilityRules = [
  param('id').isMongoId().withMessage('Invalid liability id'),
  body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('type').optional().isIn(['credit_card', 'personal_loan', 'emi', 'other']),
  body('balance').optional().isFloat({ min: 0 }),
  body('minimumPayment').optional().isFloat({ min: 0 }),
];

const liabilityIdRules = [param('id').isMongoId().withMessage('Invalid liability id')];

module.exports = { addLiabilityRules, updateLiabilityRules, liabilityIdRules };
