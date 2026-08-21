const portfolioService = require('../services/portfolio.service');
const { ValidationError } = require('../utils/errors');

const getHoldings = async (req, res, next) => {
  try {
    const holdings = await portfolioService.getHoldings(req.user._id);
    res.status(200).json({ success: true, data: { holdings } });
  } catch (err) {
    next(err);
  }
};

const addHolding = async (req, res, next) => {
  try {
    const holding = await portfolioService.addHolding(req.user._id, req.body);
    res.status(201).json({ success: true, data: { holding } });
  } catch (err) {
    next(err);
  }
};

const updateHolding = async (req, res, next) => {
  try {
    const holding = await portfolioService.updateHolding(req.user._id, req.params.id, req.body);
    res.status(200).json({ success: true, data: { holding } });
  } catch (err) {
    next(err);
  }
};

const deleteHolding = async (req, res, next) => {
  try {
    await portfolioService.deleteHolding(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: { status: 'deleted' } });
  } catch (err) {
    next(err);
  }
};

const getSummary = async (req, res, next) => {
  try {
    const summary = await portfolioService.getSummary(req.user._id);
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

const getPortfolioHealth = async (req, res, next) => {
  try {
    const health = await portfolioService.getPortfolioHealth(req.user._id);
    res.status(200).json({ success: true, data: health });
  } catch (err) {
    next(err);
  }
};

const getBenchmarkComparison = async (req, res, next) => {
  try {
    const comparison = await portfolioService.getBenchmarkComparison(req.user._id);
    res.status(200).json({ success: true, data: comparison });
  } catch (err) {
    next(err);
  }
};

const importCsv = async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('No file uploaded.', 'file');
    const result = await portfolioService.importFromCsv(req.user._id, req.file.buffer.toString('utf-8'));
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getHoldings, addHolding, updateHolding, deleteHolding, getSummary,
  getPortfolioHealth, getBenchmarkComparison, importCsv,
};
