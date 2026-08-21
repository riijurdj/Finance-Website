const express = require('express');
const watchlistController = require('../controllers/watchlist.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { addStockRules, tickerParamRules, setAlertRules } = require('../validators/watchlist.validator');

const router = express.Router();

router.use(auth); // watchlists are per-user

/** GET /api/v1/watchlist — watched stocks with live prices + alert-triggered status */
router.get('/', watchlistController.getWatchlist);

/** POST /api/v1/watchlist — add a stock to the watchlist */
router.post('/', addStockRules, validate, watchlistController.addStock);

/** DELETE /api/v1/watchlist/:ticker — remove a stock from the watchlist */
router.delete('/:ticker', tickerParamRules, validate, watchlistController.removeStock);

/** PUT /api/v1/watchlist/:ticker/alert — set or clear price alert thresholds */
router.put('/:ticker/alert', setAlertRules, validate, watchlistController.setAlert);

module.exports = router;
