const KeywordCategorizationStrategy = require('./keyword.strategy');
const GeminiCategorizationStrategy = require('./gemini.strategy');
const HybridCategorizationStrategy = require('./hybrid.strategy');

const CATEGORIZATION_STRATEGIES = {
  keyword: new KeywordCategorizationStrategy(),
  gemini: new GeminiCategorizationStrategy(),
  hybrid: new HybridCategorizationStrategy(),
};

function getCategorizationStrategy(name = process.env.CATEGORIZATION_STRATEGY || 'hybrid') {
  return CATEGORIZATION_STRATEGIES[name] || CATEGORIZATION_STRATEGIES.hybrid;
}

module.exports = { CATEGORIZATION_STRATEGIES, getCategorizationStrategy };
