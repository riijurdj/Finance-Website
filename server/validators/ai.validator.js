const { body, param } = require('express-validator');
const { TICKER_REGEX } = require('../config/constants');

const MAX_HISTORY_MESSAGES = 20;

const chatRules = [
  body('message').isString().trim().isLength({ min: 1, max: 500 }).withMessage('Message must be 1-500 characters'),
  body('history').optional().isArray({ max: MAX_HISTORY_MESSAGES }).withMessage(`history can have at most ${MAX_HISTORY_MESSAGES} messages`),
  body('history.*.role').optional().isIn(['user', 'model']).withMessage('Invalid history role'),
  body('history.*.text').optional().isString().trim().isLength({ min: 1, max: 2000 }),
];

const categorizeExpenseRules = [
  body('description').isString().trim().isLength({ min: 1, max: 200 }).withMessage('Description is required'),
];

const stockAnalysisRules = [
  param('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
];

module.exports = { chatRules, categorizeExpenseRules, stockAnalysisRules };
