const { body, param } = require('express-validator');
const { TICKER_REGEX } = require('../config/constants');

const addHoldingRules = [
  body('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  body('exchange').isIn(['NSE', 'BSE']).withMessage('Exchange must be NSE or BSE'),
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('sector').optional().isString().trim().isLength({ max: 50 }),
  body('quantity').isFloat({ min: 0.0001 }).withMessage('Quantity must be positive'),
  body('avgBuyPrice').isFloat({ min: 0.01 }).withMessage('avgBuyPrice must be positive'),
  body('currency').optional().isString().isLength({ max: 5 }),
  body('assetClass').optional().isIn(['equity', 'mutual_fund', 'gold', 'fd', 'crypto']),
  body('date').optional().isISO8601().withMessage('Invalid date format'),
];

const updateHoldingRules = [
  param('id').isMongoId().withMessage('Invalid holding id'),
  body('ticker').optional().isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  body('exchange').optional().isIn(['NSE', 'BSE']),
  body('name').optional().isString().trim().isLength({ max: 100 }),
  body('sector').optional().isString().trim().isLength({ max: 50 }),
  body('quantity').optional().isFloat({ min: 0.0001 }),
  body('avgBuyPrice').optional().isFloat({ min: 0.01 }),
  body('currency').optional().isString().isLength({ max: 5 }),
  body('assetClass').optional().isIn(['equity', 'mutual_fund', 'gold', 'fd', 'crypto']),
];

const holdingIdRules = [param('id').isMongoId().withMessage('Invalid holding id')];

module.exports = { addHoldingRules, updateHoldingRules, holdingIdRules };
