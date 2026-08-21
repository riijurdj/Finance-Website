const signalService = require('../services/signal.service');

/** GET /api/v1/signals — generate/retrieve signals for the user's watchlist stocks */
const getSignals = async (req, res, next) => {
  try {
    const signals = await signalService.getSignalsForWatchlist(req.user._id);
    res.status(200).json({ success: true, data: { signals } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/signals/:ticker — signal for a single stock */
const getSignal = async (req, res, next) => {
  try {
    const signal = await signalService.getSignal(req.params.ticker);
    res.status(200).json({ success: true, data: { signal } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/signals/track-record — aggregate win rate/avg return/profit factor per horizon */
const getTrackRecord = async (req, res, next) => {
  try {
    const trackRecord = await signalService.getTrackRecord();
    res.status(200).json({ success: true, data: trackRecord });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/signals/backtest — { ticker, startDate, endDate } → simulated trade log + performance */
const backtest = async (req, res, next) => {
  try {
    const { ticker, startDate, endDate } = req.body;
    const result = await signalService.runBacktest(ticker, startDate, endDate);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = { getSignals, getSignal, getTrackRecord, backtest };
