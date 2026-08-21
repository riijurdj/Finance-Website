const express = require('express');
const stockController = require('../controllers/stock.controller');
const validate = require('../middleware/validate.middleware');
const { tickerParamRules, historyRules, searchRules } = require('../validators/stock.validator');

const router = express.Router();

// No auth middleware on this router, intentionally: 03_tech_architecture.md's API
// Contract marks Portfolio/Expense/AI routes "(all protected)" but not Stock Routes —
// this is public market data, not user-specific, so there's nothing to protect.

/** GET /api/v1/stocks/market — Nifty50 + Sensex + top movers */
router.get('/market', stockController.getMarket);

/** GET /api/v1/stocks/search?q=reliance — autocomplete stock search */
router.get('/search', searchRules, validate, stockController.search);

/** GET /api/v1/stocks/price/:ticker — current price + % change */
router.get('/price/:ticker', tickerParamRules, validate, stockController.getPrice);

/** GET /api/v1/stocks/history/:ticker?period=1m|3m|1y — OHLCV history */
router.get('/history/:ticker', historyRules, validate, stockController.getHistory);

/** GET /api/v1/stocks/fundamentals/:ticker — PE, EPS, market cap, 52w high/low, dividend yield */
router.get('/fundamentals/:ticker', tickerParamRules, validate, stockController.getFundamentals);

module.exports = router;
