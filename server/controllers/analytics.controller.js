const analyticsService = require('../services/analytics.service');

const getHealthScore = async (req, res, next) => {
  try {
    const score = await analyticsService.getHealthScore(req.user._id);
    res.status(200).json({ success: true, data: score });
  } catch (err) {
    next(err);
  }
};

const getSpendingBreakdown = async (req, res, next) => {
  try {
    const breakdown = await analyticsService.getSpendingBreakdown(req.user._id);
    res.status(200).json({ success: true, data: breakdown });
  } catch (err) {
    next(err);
  }
};

const getNetWorthChange = async (req, res, next) => {
  try {
    const change = await analyticsService.getNetWorthChange(req.user._id);
    res.status(200).json({ success: true, data: change });
  } catch (err) {
    next(err);
  }
};

module.exports = { getHealthScore, getSpendingBreakdown, getNetWorthChange };
