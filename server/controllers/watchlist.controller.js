const watchlistService = require('../services/watchlist.service');

/** GET /api/v1/watchlist — user's watched stocks with live prices + alert status */
const getWatchlist = async (req, res, next) => {
  try {
    const stocks = await watchlistService.getWatchlist(req.user._id);
    res.status(200).json({ success: true, data: { stocks } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/watchlist — add a stock to the watchlist */
const addStock = async (req, res, next) => {
  try {
    await watchlistService.addStock(req.user._id, req.body);
    res.status(201).json({ success: true, data: { status: 'added' } });
  } catch (err) {
    next(err);
  }
};

/** DELETE /api/v1/watchlist/:ticker — remove a stock from the watchlist */
const removeStock = async (req, res, next) => {
  try {
    await watchlistService.removeStock(req.user._id, req.params.ticker);
    res.status(200).json({ success: true, data: { status: 'removed' } });
  } catch (err) {
    next(err);
  }
};

/** PUT /api/v1/watchlist/:ticker/alert — set or clear price alert thresholds */
const setAlert = async (req, res, next) => {
  try {
    await watchlistService.setAlert(req.user._id, req.params.ticker, req.body);
    res.status(200).json({ success: true, data: { status: 'updated' } });
  } catch (err) {
    next(err);
  }
};

module.exports = { getWatchlist, addStock, removeStock, setAlert };
