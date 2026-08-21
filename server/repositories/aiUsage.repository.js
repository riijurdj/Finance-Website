const AIUsage = require('../models/AIUsage.model');

// Not user-owned-resource-scoped in the BaseRepository sense (no _id lookups
// by another user's guess) — a simple per-user-per-day counter.
class AIUsageRepository {
  async incrementAndGet(userId, date) {
    const doc = await AIUsage.findOneAndUpdate(
      { userId, date },
      { $inc: { count: 1 } },
      { new: true, upsert: true }
    ).lean();
    return doc.count;
  }
}

module.exports = new AIUsageRepository();
