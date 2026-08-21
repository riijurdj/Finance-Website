const mongoose = require('mongoose');
const { AMFI_NAV_CACHE_TTL_SECONDS } = require('../config/constants');

// Single-document cache of AMFI's entire daily NAV file (~15k schemes, one
// blob) — not user-scoped and not per-ticker like StockCache, since AMFI
// publishes the whole file at once. See amfiNavCache.repository.js's
// findLatest()/replace().
const AmfiNavCacheSchema = new mongoose.Schema({
  navByScheme: { type: mongoose.Schema.Types.Mixed, required: true },
  fetchedAt: { type: Date, default: Date.now },
});

AmfiNavCacheSchema.index({ fetchedAt: 1 }, { expireAfterSeconds: AMFI_NAV_CACHE_TTL_SECONDS });

module.exports = mongoose.model('AmfiNavCache', AmfiNavCacheSchema);
