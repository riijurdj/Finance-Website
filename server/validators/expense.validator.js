const { body, param, query } = require('express-validator');
const { PAGINATION } = require('../config/constants');
const categoryService = require('../services/category.service');

// Category is user-extensible (built-in EXPENSE_CATEGORIES + that user's
// custom Category rows), so it can't be a static isIn() list — this async
// custom validator replaces it everywhere a category field is checked.
const isValidCategory = (value, { req }) => {
  if (value === undefined) return true;
  return categoryService.isValidCategory(req.user._id, value).then((ok) => {
    if (!ok) throw new Error('Invalid category');
  });
};

const addTransactionRules = [
  body('type').isIn(['expense', 'income']).withMessage('Type must be expense or income'),
  body('amount').isFloat({ min: 0.01, max: 10000000 }).withMessage('Amount must be a positive number'),
  body('category').optional().custom(isValidCategory),
  body('description').optional().isString().trim().isLength({ max: 200 }),
  body('date').isISO8601().withMessage('Invalid date format'),
  body('isRecurring').optional().isBoolean(),
  body('recurringFrequency').optional().isIn(['monthly', 'weekly', 'yearly']),
  body('tags').optional().isArray({ max: 20 }).withMessage('Too many tags'),
  body('tags.*').optional().isString().trim().isLength({ max: 30 }).withMessage('Tag too long'),
];

const updateTransactionRules = [
  param('id').isMongoId().withMessage('Invalid transaction id'),
  body('type').optional().isIn(['expense', 'income']),
  body('amount').optional().isFloat({ min: 0.01, max: 10000000 }),
  body('category').optional().custom(isValidCategory),
  body('description').optional().isString().trim().isLength({ max: 200 }),
  body('date').optional().isISO8601(),
  body('isRecurring').optional().isBoolean(),
  body('recurringFrequency').optional().isIn(['monthly', 'weekly', 'yearly']),
  body('tags').optional().isArray({ max: 20 }).withMessage('Too many tags'),
  body('tags.*').optional().isString().trim().isLength({ max: 30 }).withMessage('Tag too long'),
];

const transactionIdRules = [param('id').isMongoId().withMessage('Invalid transaction id')];

const listTransactionsRules = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: PAGINATION.MAX_LIMIT }).toInt(),
  query('category').optional().custom(isValidCategory),
  query('type').optional().isIn(['expense', 'income']),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
  query('search').optional().isString().trim().isLength({ max: 100 }),
];

const setBudgetRules = [
  body('category').notEmpty().withMessage('Category is required').bail().custom(isValidCategory),
  body('limit').isFloat({ min: 0 }).withMessage('Limit must be a non-negative number'),
];

module.exports = {
  addTransactionRules,
  updateTransactionRules,
  transactionIdRules,
  listTransactionsRules,
  setBudgetRules,
};
