const mongoose = require('mongoose');
const { IPO_CALENDAR_CACHE_TTL_SECONDS } = require('../config/constants');

// Single-document cache of one broad Finnhub IPO calendar pull (30 days
// back to 1 year forward) — not user-scoped, mirrors AmfiNavCache.model.js's
// shared-whole-file pattern. Both the window-filtered "upcoming" browse and
// the name-substring "search" read from this same cached pull, filtering
// in-memory, rather than making a separate Finnhub call per window.
const IpoCalendarCacheSchema = new mongoose.Schema({
  ipos: { type: [mongoose.Schema.Types.Mixed], required: true },
  fetchedAt: { type: Date, default: Date.now },
});

IpoCalendarCacheSchema.index({ fetchedAt: 1 }, { expireAfterSeconds: IPO_CALENDAR_CACHE_TTL_SECONDS });

module.exports = mongoose.model('IpoCalendarCache', IpoCalendarCacheSchema);
