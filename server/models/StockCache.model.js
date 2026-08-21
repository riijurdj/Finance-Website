const mongoose = require('mongoose');
const { STOCK_CACHE_TTL_SECONDS } = require('../config/constants');

const StockCacheSchema = new mongoose.Schema({
  cacheKey: { type: String, required: true, unique: true }, // e.g. "RELIANCE.NS:price"
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  cachedAt: { type: Date, default: Date.now },
});

StockCacheSchema.index({ cachedAt: 1 }, { expireAfterSeconds: STOCK_CACHE_TTL_SECONDS });

module.exports = mongoose.model('StockCache', StockCacheSchema);
