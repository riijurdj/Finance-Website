const aiService = require('../services/ai.service');

const analyzePortfolio = async (req, res, next) => {
  try {
    const analysis = await aiService.analyzePortfolio(req.user._id);
    res.status(200).json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
};

const getExpenseSuggestions = async (req, res, next) => {
  try {
    const suggestions = await aiService.getExpenseSuggestions(req.user._id);
    res.status(200).json({ success: true, data: { suggestions } });
  } catch (err) {
    next(err);
  }
};

const chat = async (req, res, next) => {
  try {
    const { message, history } = req.body;
    const { reply, action } = await aiService.chatWithAdvisor(req.user._id, message, history || []);
    res.status(200).json({ success: true, data: { reply, action } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/ai/chat/compare — { message, history } → both providers' replies side by side */
const chatCompare = async (req, res, next) => {
  try {
    const { message, history } = req.body;
    const results = await aiService.chatCompare(req.user._id, message, history || []);
    res.status(200).json({ success: true, data: { results } });
  } catch (err) {
    next(err);
  }
};

const categorizeExpense = async (req, res, next) => {
  try {
    const category = await aiService.categorizeExpense(req.body.description, req.user._id);
    res.status(200).json({ success: true, data: { category } });
  } catch (err) {
    next(err);
  }
};

const getFinancialBrief = async (req, res, next) => {
  try {
    const brief = await aiService.getFinancialBrief(req.user._id);
    res.status(200).json({ success: true, data: brief });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/ai/stock-analysis/:ticker — AI narrative over real technical + fundamental data */
const analyzeStock = async (req, res, next) => {
  try {
    const analysis = await aiService.analyzeStock(req.user._id, req.params.ticker);
    res.status(200).json({ success: true, data: analysis });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  analyzePortfolio, getExpenseSuggestions, chat, chatCompare, categorizeExpense, getFinancialBrief, analyzeStock,
};
