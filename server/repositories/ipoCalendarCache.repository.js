const IpoCalendarCache = require('../models/IpoCalendarCache.model');

// Not user-scoped — same reasoning as AmfiNavCacheRepository (a shared
// cache, not per-user data). The Mongo TTL index handles expiry, so any doc
// this finds is by definition still fresh.
class IpoCalendarCacheRepository {
  async findLatest() {
    const entry = await IpoCalendarCache.findOne().sort({ fetchedAt: -1 }).lean();
    return entry ? entry.ipos : null;
  }

  async replace(ipos) {
    await IpoCalendarCache.create({ ipos, fetchedAt: new Date() });
  }
}

module.exports = new IpoCalendarCacheRepository();
module.exports.IpoCalendarCacheRepository = IpoCalendarCacheRepository;
