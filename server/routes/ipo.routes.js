const express = require('express');
const ipoController = require('../controllers/ipo.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { getUpcomingRules, searchRules, watchRules, ipoIdRules } = require('../validators/ipo.validator');

const router = express.Router();

router.use(auth);

/** GET /api/v1/ipo/upcoming?window=1m|3m|6m|1y — auto-detect browse */
router.get('/upcoming', getUpcomingRules, validate, ipoController.getUpcoming);

/** GET /api/v1/ipo/search?q= — dynamic autocomplete for manual add */
router.get('/search', searchRules, validate, ipoController.search);

/** GET /api/v1/ipo/watch — the user's personally tracked IPOs */
router.get('/watch', ipoController.getTracked);

/** POST /api/v1/ipo/watch — add an IPO to the user's tracked list */
router.post('/watch', watchRules, validate, ipoController.watch);

/** DELETE /api/v1/ipo/watch/:id */
router.delete('/watch/:id', ipoIdRules, validate, ipoController.unwatch);

module.exports = router;
