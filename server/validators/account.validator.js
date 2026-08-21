const { body, param } = require('express-validator');

const addAccountRules = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('type').isIn(['bank', 'cash', 'fd', 'other_asset']).withMessage('Invalid account type'),
  body('balance').isFloat({ min: 0 }).withMessage('Balance must be zero or positive'),
  body('institution').optional().isString().trim().isLength({ max: 100 }),
];

const updateAccountRules = [
  param('id').isMongoId().withMessage('Invalid account id'),
  body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('type').optional().isIn(['bank', 'cash', 'fd', 'other_asset']),
  body('balance').optional().isFloat({ min: 0 }),
  body('institution').optional().isString().trim().isLength({ max: 100 }),
];

const accountIdRules = [param('id').isMongoId().withMessage('Invalid account id')];

module.exports = { addAccountRules, updateAccountRules, accountIdRules };
