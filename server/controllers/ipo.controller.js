const ipoService = require('../services/ipo.service');

/** GET /api/v1/ipo/upcoming?window=1m|3m|6m|1y */
const getUpcoming = async (req, res, next) => {
  try {
    const ipos = await ipoService.getUpcoming(req.query.window);
    res.status(200).json({ success: true, data: { ipos } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/ipo/search?q= — dynamic autocomplete for manual add */
const search = async (req, res, next) => {
  try {
    const ipos = await ipoService.search(req.query.q);
    res.status(200).json({ success: true, data: { ipos } });
  } catch (err) {
    next(err);
  }
};

/** GET /api/v1/ipo/watch — the user's personally tracked IPOs */
const getTracked = async (req, res, next) => {
  try {
    const ipos = await ipoService.getTracked(req.user._id);
    res.status(200).json({ success: true, data: { ipos } });
  } catch (err) {
    next(err);
  }
};

/** POST /api/v1/ipo/watch — add an IPO to the user's tracked list (manual pick or auto-detect browse) */
const watch = async (req, res, next) => {
  try {
    const ipo = await ipoService.watch(req.user._id, req.body);
    res.status(201).json({ success: true, data: { ipo } });
  } catch (err) {
    next(err);
  }
};

/** DELETE /api/v1/ipo/watch/:id */
const unwatch = async (req, res, next) => {
  try {
    await ipoService.unwatch(req.user._id, req.params.id);
    res.status(200).json({ success: true, data: null });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUpcoming, search, getTracked, watch, unwatch };
