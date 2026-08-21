const { AIProviderService } = require('../services/aiProvider.service');
const { AI_PROVIDERS } = require('../config/constants');

function makeMocks() {
  return {
    geminiAdapter: { generateJSON: jest.fn() },
    groqAdapter: { generateJSON: jest.fn() },
  };
}

describe('AIProviderService.getAdapter', () => {
  it('returns the named provider\'s adapter', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    expect(service.getAdapter(AI_PROVIDERS.GROQ)).toBe(mocks.groqAdapter);
    expect(service.getAdapter(AI_PROVIDERS.GEMINI)).toBe(mocks.geminiAdapter);
  });

  it('falls back to Gemini for an unknown provider name', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    expect(service.getAdapter('not-a-real-provider')).toBe(mocks.geminiAdapter);
    expect(service.getAdapter(undefined)).toBe(mocks.geminiAdapter);
  });
});

describe('AIProviderService.getOrderedProviders', () => {
  it('puts Gemini first by default (no preference / unknown preference)', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    const ordered = service.getOrderedProviders(undefined);
    expect(ordered).toEqual([
      { name: AI_PROVIDERS.GEMINI, adapter: mocks.geminiAdapter },
      { name: AI_PROVIDERS.GROQ, adapter: mocks.groqAdapter },
    ]);
  });

  it('puts Groq first when that is the user\'s preference, with Gemini as the fallback', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    const ordered = service.getOrderedProviders(AI_PROVIDERS.GROQ);
    expect(ordered).toEqual([
      { name: AI_PROVIDERS.GROQ, adapter: mocks.groqAdapter },
      { name: AI_PROVIDERS.GEMINI, adapter: mocks.geminiAdapter },
    ]);
  });

  it('always returns exactly 2 providers, even for an invalid preference', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    const ordered = service.getOrderedProviders('not-a-real-provider');
    expect(ordered).toHaveLength(2);
    expect(ordered[0].name).toBe(AI_PROVIDERS.GEMINI);
    expect(ordered[1].name).toBe(AI_PROVIDERS.GROQ);
  });
});

describe('AIProviderService.getAllProviders', () => {
  it('returns both providers, for compare mode', () => {
    const mocks = makeMocks();
    const service = new AIProviderService(mocks.geminiAdapter, mocks.groqAdapter);

    const all = service.getAllProviders();
    expect(all).toHaveLength(2);
    expect(all.map((p) => p.name).sort()).toEqual([AI_PROVIDERS.GEMINI, AI_PROVIDERS.GROQ].sort());
  });
});
