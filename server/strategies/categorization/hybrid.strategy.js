const KeywordCategorizationStrategy = require('./keyword.strategy');
const GeminiCategorizationStrategy = require('./gemini.strategy');

// Keyword first (free, instant) — only escalate to Gemini (costs quota, has
// latency) when the keyword match draws a blank. Matches the exact pattern
// documented in 13_best_practices.md §3.
class HybridCategorizationStrategy {
  constructor(keywordStrategy = new KeywordCategorizationStrategy(), geminiStrategy = new GeminiCategorizationStrategy()) {
    this.keywordStrategy = keywordStrategy;
    this.geminiStrategy = geminiStrategy;
  }

  async categorize(description, userId) {
    const keywordResult = await this.keywordStrategy.categorize(description, userId);
    if (keywordResult !== 'Other') return keywordResult;
    return this.geminiStrategy.categorize(description, userId);
  }
}

module.exports = HybridCategorizationStrategy;
