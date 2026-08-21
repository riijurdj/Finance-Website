const demoService = require('../services/demo.service');

// Every handler here is a synchronous, in-memory read from demo.service.js's
// static fixtures — none of them touch MongoDB, so there is no code path
// through which a request to this router could read or write a real user's
// data. See demo.routes.js for the corresponding "no mutation route exists"
// half of that guarantee.

const getDashboard = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getDashboard() });
};

const getHoldings = (req, res) => {
  res.status(200).json({ success: true, data: { holdings: demoService.getHoldings() } });
};

const getPortfolioSummary = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getPortfolioSummary() });
};

const getPortfolioHealth = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getPortfolioHealth() });
};

const getBenchmarkComparison = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getBenchmarkComparison() });
};

const getExpensesSummary = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getExpensesSummary() });
};

const getGoals = (req, res) => {
  res.status(200).json({ success: true, data: { goals: demoService.getGoals() } });
};

const getHealthScore = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getHealthScore() });
};

const getFinancialBrief = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getFinancialBrief() });
};

const getSignalsTrackRecord = (req, res) => {
  res.status(200).json({ success: true, data: demoService.getSignalsTrackRecord() });
};

module.exports = {
  getDashboard, getHoldings, getPortfolioSummary, getPortfolioHealth, getBenchmarkComparison,
  getExpensesSummary, getGoals, getHealthScore, getFinancialBrief, getSignalsTrackRecord,
};
