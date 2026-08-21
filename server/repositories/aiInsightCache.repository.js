const AIInsightCache = require('../models/AIInsightCache.model');

class AIInsightCacheRepository {
  async findByUserDate(userId, date) {
    return AIInsightCache.findOne({ userId, date }).lean();
  }

  async upsert(userId, date, insights) {
    return AIInsightCache.findOneAndUpdate(
      { userId, date },
      { insights, generatedAt: new Date() },
      { new: true, upsert: true }
    ).lean();
  }
}

module.exports = new AIInsightCacheRepository();
