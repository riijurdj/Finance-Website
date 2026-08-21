const express = require('express');
const aiController = require('../controllers/ai.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { chatRules, categorizeExpenseRules, stockAnalysisRules } = require('../validators/ai.validator');

const router = express.Router();

router.use(auth); // every AI route requires a logged-in user (all protected per 03_tech_architecture.md)

/** POST /api/v1/ai/portfolio-analysis — anonymized portfolio summary → Gemini → analysis */
router.post('/portfolio-analysis', aiController.analyzePortfolio);

/** POST /api/v1/ai/expense-suggestions — anonymized expense summary → Gemini → suggestions */
router.post('/expense-suggestions', aiController.getExpenseSuggestions);

/** POST /api/v1/ai/chat — { message, history } → user's preferred provider (auto-fallback) → reply */
router.post('/chat', chatRules, validate, aiController.chat);

/** POST /api/v1/ai/chat/compare — { message, history } → every provider's reply side by side */
router.post('/chat/compare', chatRules, validate, aiController.chatCompare);

/** POST /api/v1/ai/categorize-expense — { description } → Gemini → { category } */
router.post('/categorize-expense', categorizeExpenseRules, validate, aiController.categorizeExpense);

/** GET /api/v1/ai/financial-brief — net worth/health-score/savings deltas + Gemini narrative, cached once per IST day */
router.get('/financial-brief', aiController.getFinancialBrief);

/** POST /api/v1/ai/stock-analysis/:ticker — real RSI/MACD/fundamentals → AI narrative (never computes numbers itself) */
router.post('/stock-analysis/:ticker', stockAnalysisRules, validate, aiController.analyzeStock);

/** /api/v1/ai/actions/* — Sprint 7 AI Actions (propose/confirm/undo), inherits this file's auth */
router.use('/actions', require('./action.routes'));

module.exports = router;
