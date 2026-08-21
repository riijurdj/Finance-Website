const { body, param } = require('express-validator');
const { TICKER_REGEX, BACKTEST_MAX_RANGE_DAYS } = require('../config/constants');

const tickerParamRules = [
  param('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
];

const backtestRules = [
  body('ticker').isString().trim().toUpperCase().matches(TICKER_REGEX).withMessage('Invalid ticker format'),
  body('startDate').isISO8601().withMessage('Invalid startDate'),
  body('endDate')
    .isISO8601()
    .withMessage('Invalid endDate')
    .custom((endDate, { req }) => {
      const rangeDays = (new Date(endDate) - new Date(req.body.startDate)) / (1000 * 60 * 60 * 24);
      if (rangeDays <= 0) throw new Error('endDate must be after startDate');
      if (rangeDays > BACKTEST_MAX_RANGE_DAYS) throw new Error(`Date range cannot exceed ${BACKTEST_MAX_RANGE_DAYS} days`);
      return true;
    }),
];

module.exports = { tickerParamRules, backtestRules };
