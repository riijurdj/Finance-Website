const { body, param } = require('express-validator');

const addGoalRules = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('targetAmount').isFloat({ min: 0.01 }).withMessage('Target amount must be positive'),
  body('currentAmount').optional().isFloat({ min: 0 }),
  body('targetDate').optional().isISO8601().withMessage('Invalid date format'),
  body('monthlyContribution').optional().isFloat({ min: 0 }),
  body('category').optional().isString().trim().isLength({ max: 50 }),
];

const updateGoalRules = [
  param('id').isMongoId().withMessage('Invalid goal id'),
  body('name').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('targetAmount').optional().isFloat({ min: 0.01 }),
  body('currentAmount').optional().isFloat({ min: 0 }),
  body('targetDate').optional().isISO8601().withMessage('Invalid date format'),
  body('monthlyContribution').optional().isFloat({ min: 0 }),
  body('category').optional().isString().trim().isLength({ max: 50 }),
];

const goalIdRules = [param('id').isMongoId().withMessage('Invalid goal id')];

module.exports = { addGoalRules, updateGoalRules, goalIdRules };
