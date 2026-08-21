const { body, param } = require('express-validator');

const CADENCES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'annual'];

const addItemRules = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('category').optional().isString().trim().isLength({ max: 50 }),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
  body('cadence').isIn(CADENCES).withMessage('Invalid cadence'),
  body('nextDate').optional().isISO8601().withMessage('Invalid date format'),
  body('account').optional().isString().trim().isLength({ max: 100 }),
];

const updateItemRules = [
  param('id').isMongoId().withMessage('Invalid item id'),
  body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('category').optional().isString().trim().isLength({ max: 50 }),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('cadence').optional().isIn(CADENCES),
  body('nextDate').optional({ nullable: true }).isISO8601(),
  body('account').optional().isString().trim().isLength({ max: 100 }),
  body('active').optional().isBoolean(),
];

const itemIdRules = [param('id').isMongoId().withMessage('Invalid item id')];

const keepSuggestionRules = [
  body('normalizedMerchant').isString().trim().notEmpty(),
  body('patternKey').isString().trim().notEmpty(),
  body('name').isString().trim().notEmpty().isLength({ max: 100 }),
  body('category').optional({ nullable: true }).isString().trim().isLength({ max: 50 }),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
  body('cadence').isIn(CADENCES).withMessage('Invalid cadence'),
  body('nextDate').optional({ nullable: true }).isISO8601(),
];

const ignoreSuggestionRules = [
  body('patternKey').isString().trim().notEmpty(),
];

module.exports = { addItemRules, updateItemRules, itemIdRules, keepSuggestionRules, ignoreSuggestionRules };
