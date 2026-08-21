const defaultGeminiAdapter = require('../../adapters/gemini.adapter');
const defaultAiUsageService = require('../../services/aiUsage.service');
const defaultCategoryService = require('../../services/category.service');
const logger = require('../../utils/logger');

class GeminiCategorizationStrategy {
  constructor(geminiAdapter = defaultGeminiAdapter, aiUsageService = defaultAiUsageService, categoryService = defaultCategoryService) {
    this.geminiAdapter = geminiAdapter;
    this.aiUsageService = aiUsageService;
    this.categoryService = categoryService;
  }

  // Never throws — a categorization hint failing (quota exhausted, API down,
  // malformed response) must degrade to 'Other', not block adding the
  // transaction. Per NFR-REL-02.
  async categorize(description, userId) {
    if (!description) return 'Other';

    try {
      if (userId) await this.aiUsageService.checkAndIncrement(userId);

      // Includes the user's custom categories (Sprint 4) alongside the
      // fixed built-in list, so Gemini can classify into one of those too —
      // falls back to the built-in list only when there's no userId
      // (e.g. a categorization call outside a user context).
      const categories = await this.categoryService.getAllCategoryNames(userId);

      const prompt =
        `Classify this Indian personal-finance transaction description into exactly one ` +
        `of these categories: ${categories.join(', ')}.\n` +
        `Description: "${description}"\n` +
        `Respond as JSON: {"category": "..."}`;

      const result = await this.geminiAdapter.generateJSON(prompt);
      return categories.includes(result?.category) ? result.category : 'Other';
    } catch (err) {
      logger.warn('Gemini categorization failed, falling back to Other', { error: err.message });
      return 'Other';
    }
  }
}

module.exports = GeminiCategorizationStrategy;
