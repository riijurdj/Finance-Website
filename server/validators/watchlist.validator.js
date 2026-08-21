const { body, param } = require('express-validator');
const { TICKER_REGEX } = require('../config/constants');

const addStockRules = [
  body('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('exchange').optional().isIn(['NSE', 'BSE']),
];

const tickerParamRules = [
  param('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
];

const setAlertRules = [
  param('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  body('alertAbove').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('alertAbove must be a positive number'),
  body('alertBelow').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('alertBelow must be a positive number'),
];

module.exports = { addStockRules, tickerParamRules, setAlertRules };
