const express = require('express');
const analyticsController = require('../controllers/analytics.controller');
const auth = require('../middleware/auth.middleware');

const router = express.Router();

router.use(auth); // every analytics route requires a logged-in user — all read-only, all userId-scoped

/** GET /api/v1/analytics/health-score — deterministic 0-100 score + sub-scores + one-line explanation */
router.get('/health-score', analyticsController.getHealthScore);

/** GET /api/v1/analytics/spending-breakdown — category month-over-month deltas + recurring expenses */
router.get('/spending-breakdown', analyticsController.getSpendingBreakdown);

/** GET /api/v1/analytics/net-worth-change — net worth vs. the most recent prior snapshot */
router.get('/net-worth-change', analyticsController.getNetWorthChange);

module.exports = router;
