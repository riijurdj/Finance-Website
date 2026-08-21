const defaultGeminiAdapter = require('../adapters/gemini.adapter');
const defaultGroqAdapter = require('../adapters/groq.adapter');
const { AI_PROVIDERS } = require('../config/constants');

// Sprint 5 — resolves a user's preferred AI provider to an adapter, and
// orders [primary, fallback] so ai.service.js can automatically retry on the
// other provider if the preferred one is down, without either caller or
// adapter needing to know about the other.
class AIProviderService {
  constructor(geminiAdapter = defaultGeminiAdapter, groqAdapter = defaultGroqAdapter) {
    this.adapters = {
      [AI_PROVIDERS.GEMINI]: geminiAdapter,
      [AI_PROVIDERS.GROQ]: groqAdapter,
    };
  }

  getAdapter(providerName) {
    return this.adapters[providerName] || this.adapters[AI_PROVIDERS.GEMINI];
  }

  // [{ name, adapter }, { name, adapter }] — preferred provider first, the
  // other provider second (the automatic-fallback target).
  getOrderedProviders(preferredProvider) {
    const primaryName = this.adapters[preferredProvider] ? preferredProvider : AI_PROVIDERS.GEMINI;
    const fallbackName = primaryName === AI_PROVIDERS.GEMINI ? AI_PROVIDERS.GROQ : AI_PROVIDERS.GEMINI;
    return [
      { name: primaryName, adapter: this.adapters[primaryName] },
      { name: fallbackName, adapter: this.adapters[fallbackName] },
    ];
  }

  getAllProviders() {
    return Object.entries(this.adapters).map(([name, adapter]) => ({ name, adapter }));
  }
}

const aiProviderService = new AIProviderService();
module.exports = aiProviderService;
module.exports.AIProviderService = AIProviderService;
