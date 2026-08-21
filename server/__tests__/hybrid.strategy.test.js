const HybridCategorizationStrategy = require('../strategies/categorization/hybrid.strategy');

function makeMocks() {
  const keywordStrategy = { categorize: jest.fn() };
  const geminiStrategy = { categorize: jest.fn() };
  return { keywordStrategy, geminiStrategy };
}

describe('HybridCategorizationStrategy.categorize', () => {
  it('returns the keyword match without ever calling Gemini', async () => {
    const { keywordStrategy, geminiStrategy } = makeMocks();
    keywordStrategy.categorize.mockResolvedValue('Food & Dining');

    const strategy = new HybridCategorizationStrategy(keywordStrategy, geminiStrategy);
    const result = await strategy.categorize('Zomato order', 'user1');

    expect(result).toBe('Food & Dining');
    expect(geminiStrategy.categorize).not.toHaveBeenCalled();
  });

  it('escalates to Gemini when the keyword strategy draws a blank (Other)', async () => {
    const { keywordStrategy, geminiStrategy } = makeMocks();
    keywordStrategy.categorize.mockResolvedValue('Other');
    geminiStrategy.categorize.mockResolvedValue('Shopping');

    const strategy = new HybridCategorizationStrategy(keywordStrategy, geminiStrategy);
    const result = await strategy.categorize('some obscure description', 'user1');

    expect(result).toBe('Shopping');
    expect(geminiStrategy.categorize).toHaveBeenCalledWith('some obscure description', 'user1');
  });
});
