const express = require('express');
const demoController = require('../controllers/demo.controller');

const router = express.Router();

// NO auth middleware, and — just as importantly — NO POST/PUT/DELETE handler
// is ever registered on this router. That's the actual enforcement
// mechanism per 17_product_strategy.md §16's "impossible to mutate,
// server-side" requirement: there is no mutating code path here to guard,
// because none exists. A mutating request against any /demo/* path falls
// through to app.js's global 404 handler, not a "demo data is read-only"
// check that could itself have a bug.

/** GET /api/v1/demo/dashboard */
router.get('/dashboard', demoController.getDashboard);

/** GET /api/v1/demo/portfolio */
router.get('/portfolio', demoController.getHoldings);

/** GET /api/v1/demo/portfolio/summary */
router.get('/portfolio/summary', demoController.getPortfolioSummary);

/** GET /api/v1/demo/portfolio/health */
router.get('/portfolio/health', demoController.getPortfolioHealth);

/** GET /api/v1/demo/portfolio/benchmark */
router.get('/portfolio/benchmark', demoController.getBenchmarkComparison);

/** GET /api/v1/demo/expenses/summary */
router.get('/expenses/summary', demoController.getExpensesSummary);

/** GET /api/v1/demo/goals */
router.get('/goals', demoController.getGoals);

/** GET /api/v1/demo/analytics/health-score */
router.get('/analytics/health-score', demoController.getHealthScore);

/** GET /api/v1/demo/ai/financial-brief */
router.get('/ai/financial-brief', demoController.getFinancialBrief);

/** GET /api/v1/demo/signals/track-record */
router.get('/signals/track-record', demoController.getSignalsTrackRecord);

module.exports = router;
