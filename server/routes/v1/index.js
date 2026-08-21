const express = require('express');

const router = express.Router();

/**
 * GET /api/v1/health
 * Liveness check — no auth required.
 */
router.get('/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' } });
});

router.use('/auth', require('../auth.routes'));
router.use('/portfolio', require('../portfolio.routes'));
router.use('/accounts', require('../account.routes'));
router.use('/liabilities', require('../liability.routes'));
router.use('/goals', require('../goal.routes'));
router.use('/inbox', require('../inbox.routes'));
router.use('/analytics', require('../analytics.routes'));
router.use('/stocks', require('../stock.routes'));
router.use('/expenses', require('../expense.routes'));
router.use('/dashboard', require('../dashboard.routes'));
router.use('/ai', require('../ai.routes'));
router.use('/signals', require('../signal.routes'));
router.use('/watchlist', require('../watchlist.routes'));
router.use('/settings', require('../settings.routes'));
router.use('/demo', require('../demo.routes'));
router.use('/admin', require('../admin.routes'));
router.use('/tags', require('../tag.routes'));
router.use('/rules', require('../rule.routes'));
router.use('/documents', require('../document.routes'));
router.use('/recurring', require('../recurring.routes'));
router.use('/subscriptions', require('../subscription.routes'));
router.use('/categories', require('../category.routes'));
router.use('/ipo', require('../ipo.routes'));

module.exports = router;
