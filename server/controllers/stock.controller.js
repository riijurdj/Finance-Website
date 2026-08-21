const stockService = require('../services/stock.service');

const getPrice = async (req, res, next) => {
  try {
    const price = await stockService.getCurrentPrice(req.params.ticker);
    res.status(200).json({ success: true, data: price });
  } catch (err) {
    next(err);
  }
};

const getHistory = async (req, res, next) => {
  try {
    const history = await stockService.getPriceHistory(req.params.ticker, req.query.period);
    res.status(200).json({ success: true, data: { history } });
  } catch (err) {
    next(err);
  }
};

const getFundamentals = async (req, res, next) => {
  try {
    const fundamentals = await stockService.getFundamentals(req.params.ticker);
    res.status(200).json({ success: true, data: fundamentals });
  } catch (err) {
    next(err);
  }
};

const search = async (req, res, next) => {
  try {
    const results = await stockService.searchStocks(req.query.q);
    res.status(200).json({ success: true, data: { results } });
  } catch (err) {
    next(err);
  }
};

const getMarket = async (req, res, next) => {
  try {
    const overview = await stockService.getMarketOverview();
    res.status(200).json({ success: true, data: overview });
  } catch (err) {
    next(err);
  }
};

module.exports = { getPrice, getHistory, getFundamentals, search, getMarket };
