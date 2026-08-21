const GeminiCategorizationStrategy = require('../strategies/categorization/gemini.strategy');
const { EXPENSE_CATEGORIES } = require('../config/constants');

function makeMocks() {
  const geminiAdapter = { generateJSON: jest.fn() };
  const aiUsageService = { checkAndIncrement: jest.fn().mockResolvedValue(1) };
  const categoryService = { getAllCategoryNames: jest.fn().mockResolvedValue(EXPENSE_CATEGORIES) };
  return { geminiAdapter, aiUsageService, categoryService };
}

describe('GeminiCategorizationStrategy.categorize', () => {
  it('returns Gemini\'s category when it is a valid EXPENSE_CATEGORIES value', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    geminiAdapter.generateJSON.mockResolvedValue({ category: 'Groceries' });

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    const result = await strategy.categorize('BigBasket weekly order', 'user1');

    expect(result).toBe('Groceries');
    expect(aiUsageService.checkAndIncrement).toHaveBeenCalledWith('user1');
  });

  it('includes the user\'s custom categories alongside the built-in list in the prompt', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    categoryService.getAllCategoryNames.mockResolvedValue([...EXPENSE_CATEGORIES, 'Pet Care']);
    geminiAdapter.generateJSON.mockResolvedValue({ category: 'Pet Care' });

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    const result = await strategy.categorize('Vet visit', 'user1');

    expect(result).toBe('Pet Care');
    const [prompt] = geminiAdapter.generateJSON.mock.calls[0];
    expect(prompt).toContain('Pet Care');
  });

  it('sends only the description in the prompt — never raw userId, name, or email', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    geminiAdapter.generateJSON.mockResolvedValue({ category: 'Other' });

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    await strategy.categorize('some description', 'user1');

    const [prompt] = geminiAdapter.generateJSON.mock.calls[0];
    expect(prompt).not.toContain('user1');
    EXPENSE_CATEGORIES.forEach((c) => expect(prompt).toContain(c));
  });

  it('falls back to Other if Gemini returns an invalid category', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    geminiAdapter.generateJSON.mockResolvedValue({ category: 'Not A Real Category' });

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    expect(await strategy.categorize('desc', 'user1')).toBe('Other');
  });

  it('falls back to Other (never throws) when the quota is exceeded', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    aiUsageService.checkAndIncrement.mockRejectedValue(new Error('quota exceeded'));

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    expect(await strategy.categorize('desc', 'user1')).toBe('Other');
    expect(geminiAdapter.generateJSON).not.toHaveBeenCalled();
  });

  it('falls back to Other (never throws) when the Gemini call itself fails', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    geminiAdapter.generateJSON.mockRejectedValue(new Error('API down'));

    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);
    expect(await strategy.categorize('desc', 'user1')).toBe('Other');
  });

  it('returns Other without calling Gemini when there is no description', async () => {
    const { geminiAdapter, aiUsageService, categoryService } = makeMocks();
    const strategy = new GeminiCategorizationStrategy(geminiAdapter, aiUsageService, categoryService);

    expect(await strategy.categorize('', 'user1')).toBe('Other');
    expect(geminiAdapter.generateJSON).not.toHaveBeenCalled();
  });
});
