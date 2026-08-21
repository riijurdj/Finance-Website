const { query } = require('express-validator');
const { PERIODS } = require('../config/constants');

const getSummaryRules = [
  query('period').optional().isIn(PERIODS).withMessage('Invalid period'),
];

const exportDashboardRules = [
  query('format').isIn(['xlsx', 'pdf']).withMessage('format must be xlsx or pdf'),
];

module.exports = { getSummaryRules, exportDashboardRules };
