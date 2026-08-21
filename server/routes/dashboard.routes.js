const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { getSummaryRules, exportDashboardRules } = require('../validators/dashboard.validator');

const router = express.Router();

/** GET /api/v1/dashboard/summary?period= — net worth, portfolio value, cash flow, P&L */
router.get('/summary', auth, getSummaryRules, validate, dashboardController.getSummary);

/** GET /api/v1/dashboard/export?format=xlsx|pdf — downloadable Excel/PDF report of the dashboard summary */
router.get('/export', auth, exportDashboardRules, validate, dashboardController.exportDashboard);

module.exports = router;
