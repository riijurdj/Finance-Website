const express = require('express');
const signalController = require('../controllers/signal.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { tickerParamRules, backtestRules } = require('../validators/signal.validator');

const router = express.Router();

router.use(auth); // signal generation is driven by the user's own watchlist

/** GET /api/v1/signals — signals for every stock on the user's watchlist */
router.get('/', signalController.getSignals);

/** GET /api/v1/signals/track-record — aggregate win rate/avg return/profit factor per 1d/5d/20d horizon */
router.get('/track-record', signalController.getTrackRecord);

/** POST /api/v1/signals/backtest — { ticker, startDate, endDate } → simulated trade log + performance */
router.post('/backtest', backtestRules, validate, signalController.backtest);

/** GET /api/v1/signals/:ticker — signal for one stock — registered LAST, after the static routes above */
router.get('/:ticker', tickerParamRules, validate, signalController.getSignal);

module.exports = router;
