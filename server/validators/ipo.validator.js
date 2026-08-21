const { body, query, param } = require('express-validator');
const { IPO_WINDOW_TO_DAYS } = require('../config/constants');

const getUpcomingRules = [
  query('window').isIn(Object.keys(IPO_WINDOW_TO_DAYS)).withMessage('window must be one of 1m, 3m, 6m, 1y'),
];

const searchRules = [
  query('q').isString().trim().isLength({ min: 1, max: 100 }).withMessage('q is required'),
];

const watchRules = [
  body('name').isString().trim().isLength({ min: 1, max: 200 }).withMessage('name is required'),
  body('symbol').optional({ nullable: true }).isString().trim().isLength({ max: 20 }),
  body('expectedDate').optional({ nullable: true }).isISO8601().withMessage('Invalid expectedDate'),
  body('priceRange').optional({ nullable: true }).isString().trim().isLength({ max: 50 }),
  body('status').optional({ nullable: true }).isString().trim().isLength({ max: 50 }),
  body('source').optional().isIn(['manual', 'auto']),
];

const ipoIdRules = [param('id').isMongoId().withMessage('Invalid IPO id')];

module.exports = { getUpcomingRules, searchRules, watchRules, ipoIdRules };
