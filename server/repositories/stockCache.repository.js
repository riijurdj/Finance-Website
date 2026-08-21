const StockCache = require('../models/StockCache.model');

// Not user-scoped — a shared cache keyed by ticker+kind, so it doesn't fit
// BaseRepository's userId-scoped pattern (same reasoning as Signal).
class StockCacheRepository {
  async get(cacheKey) {
    const entry = await StockCache.findOne({ cacheKey }).lean();
    return entry ? entry.data : null;
  }

  async set(cacheKey, data) {
    await StockCache.findOneAndUpdate(
      { cacheKey },
      { data, cachedAt: new Date() },
      { upsert: true }
    );
  }
}

module.exports = new StockCacheRepository();
