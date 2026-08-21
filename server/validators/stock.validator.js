const { param, query } = require('express-validator');
const { TICKER_REGEX } = require('../config/constants');

const tickerParamRules = [param('ticker').matches(TICKER_REGEX).withMessage('Invalid ticker format')];

const historyRules = [
  param('ticker').matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  query('period').optional().isIn(['1m', '3m', '1y']).withMessage('period must be 1m, 3m, or 1y'),
];

const searchRules = [
  query('q').isString().trim().isLength({ min: 1, max: 50 }).withMessage('q is required'),
];

module.exports = { tickerParamRules, historyRules, searchRules };
