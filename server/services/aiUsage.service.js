const defaultAiUsageRepo = require('../repositories/aiUsage.repository');
const { getISTDateKey } = require('../utils/dateKey');
const { RateLimitError } = require('../utils/errors');
const { AI_DAILY_LIMIT } = require('../config/constants');

// Shared quota guard — every Gemini call in the app (ai.service.js's own
// features AND gemini.strategy.js's auto-categorization) goes through this,
// so the 30/day limit is a true per-user total, not per-feature.
class AIUsageService {
  constructor(aiUsageRepo = defaultAiUsageRepo) {
    this.aiUsageRepo = aiUsageRepo;
  }

  async checkAndIncrement(userId) {
    const count = await this.aiUsageRepo.incrementAndGet(userId, getISTDateKey());
    if (count > AI_DAILY_LIMIT) {
      throw new RateLimitError(`Daily AI limit reached (${AI_DAILY_LIMIT}/day). Try again tomorrow.`);
    }
    return count;
  }
}

const aiUsageService = new AIUsageService();
module.exports = aiUsageService;
module.exports.AIUsageService = AIUsageService;
