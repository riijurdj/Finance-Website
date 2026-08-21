const AmfiNavCache = require('../models/AmfiNavCache.model');

// Not user-scoped — same reasoning as StockCacheRepository (a shared cache,
// not per-user data). The Mongo TTL index handles expiry, so any doc this
// finds is by definition still fresh.
class AmfiNavCacheRepository {
  async findLatest() {
    const entry = await AmfiNavCache.findOne().sort({ fetchedAt: -1 }).lean();
    return entry ? entry.navByScheme : null;
  }

  async replace(navByScheme) {
    await AmfiNavCache.create({ navByScheme, fetchedAt: new Date() });
  }
}

module.exports = new AmfiNavCacheRepository();
