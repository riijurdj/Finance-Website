const { AIService } = require('../services/ai.service');

function makeMocks() {
  const geminiAdapter = {
    generateJSON: jest.fn(), generateText: jest.fn(), sendChatMessage: jest.fn(), sendChatMessageJSON: jest.fn(),
  };
  const groqAdapter = {
    generateJSON: jest.fn(), generateText: jest.fn(), sendChatMessage: jest.fn(), sendChatMessageJSON: jest.fn(),
  };
  const aiUsageService = { checkAndIncrement: jest.fn().mockResolvedValue(1) };
  const aiInsightCacheRepo = { findByUserDate: jest.fn(), upsert: jest.fn() };
  const userRepo = { findByPk: jest.fn() };
  const portfolioService = { getHoldings: jest.fn(), getSummary: jest.fn() };
  const expenseService = { getSummary: jest.fn() };
  const dashboardService = { getSummary: jest.fn() };
  const geminiCategorizer = { categorize: jest.fn() };
  const analyticsService = { getHealthScore: jest.fn(), getNetWorthChange: jest.fn(), getSpendingBreakdown: jest.fn() };
  const goalService = { getGoals: jest.fn().mockResolvedValue([]) };
  const actionService = { propose: jest.fn() };
  const categoryService = { getAllCategoryNames: jest.fn().mockResolvedValue(['Food & Dining', 'Shopping', 'Groceries', 'Other']) };
  // Mirrors the real aiProvider.service.js's ordering contract: preferred
  // provider first, the other second — driven by the two mock adapters
  // above so existing tests (which only ever set up `geminiAdapter`) keep
  // working unchanged, since a REAL_USER with no `aiProvider` set falls
  // back to 'gemini' first, same as production.
  const aiProviderService = {
    getOrderedProviders: jest.fn((preferred) => {
      const order = preferred === 'groq' ? ['groq', 'gemini'] : ['gemini', 'groq'];
      return order.map((name) => ({ name, adapter: name === 'gemini' ? geminiAdapter : groqAdapter }));
    }),
    getAllProviders: jest.fn(() => [
      { name: 'gemini', adapter: geminiAdapter },
      { name: 'groq', adapter: groqAdapter },
    ]),
  };
  const signalService = { getSignal: jest.fn() };
  const stockService = { getFundamentals: jest.fn(), getCurrentPrice: jest.fn() };
  return {
    geminiAdapter, groqAdapter, aiUsageService, aiInsightCacheRepo, userRepo,
    portfolioService, expenseService, dashboardService, geminiCategorizer,
    analyticsService, goalService, actionService, categoryService, aiProviderService,
    signalService, stockService,
  };
}

function makeService(mocks) {
  return new AIService(
    mocks.geminiAdapter, mocks.aiUsageService, mocks.aiInsightCacheRepo, mocks.userRepo,
    mocks.portfolioService, mocks.expenseService, mocks.dashboardService, mocks.geminiCategorizer,
    mocks.analyticsService, mocks.goalService, mocks.actionService, mocks.categoryService,
    mocks.aiProviderService, mocks.signalService, mocks.stockService
  );
}

const REAL_HEALTH_SCORE = {
  overall: 72, explanation: 'Up 3 points since 2026-08-13 — mainly because spending control improved.',
  subScores: { savings: 80, emergencyFund: 60, debt: 100, investing: 50, diversification: 65, spendingControl: 70 },
  asOf: '2026-08-14',
};

const REAL_SPENDING_BREAKDOWN = {
  categories: [
    { category: 'Food & Dining', current: 8000, previous: 5000, delta: 3000, deltaPct: 60 },
  ],
  totalCurrent: 8000, totalPrevious: 5000, totalDelta: 3000,
  savings: { currentRate: 45, previousRate: 40, delta: 5, trend: 'up' },
  recurringExpenses: [],
};

const REAL_NET_WORTH_CHANGE = {
  netWorth: 550000, previousNetWorth: 500000, previousDate: '2026-08-10', change: 50000, changePct: 10,
  breakdown: { cash: 20000, investments: 20000, other: 10000, liabilities: 0 }, asOf: '2026-08-14',
};

const REAL_USER = {
  _id: 'user1', name: 'Riiju Jagetiya', email: 'riiju@example.com', riskAppetite: 'moderate',
};

const REAL_HOLDINGS = [
  {
    ticker: 'RELIANCE.NS', sector: 'Energy', currentValue: 25000, quantity: 10, avgBuyPrice: 2500,
    transactions: [{ date: '2025-06-01' }], createdAt: '2025-06-01',
  },
  {
    ticker: 'TCS.NS', sector: 'IT', currentValue: 15000, quantity: 5, avgBuyPrice: 3000,
    transactions: [{ date: '2025-09-01' }], createdAt: '2025-09-01',
  },
];

describe('AIService.analyzePortfolio', () => {
  it('never sends raw ticker, quantity, price, name, or email to Gemini — only anonymized percentages', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.portfolioService.getHoldings.mockResolvedValue(REAL_HOLDINGS);
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 35000, currentValue: 40000, pnl: 5000, pnlPct: 14.3 });
    mocks.geminiAdapter.generateJSON.mockResolvedValue({ analysis: 'ok', suggestion: 'diversify' });

    const service = makeService(mocks);
    await service.analyzePortfolio('user1');

    const [prompt] = mocks.geminiAdapter.generateJSON.mock.calls[0];
    // Must NEVER appear — raw identifiers and raw values:
    expect(prompt).not.toContain('Riiju');
    expect(prompt).not.toContain('riiju@example.com');
    expect(prompt).not.toContain('RELIANCE.NS');
    expect(prompt).not.toContain('TCS.NS');
    expect(prompt).not.toContain('25000');
    expect(prompt).not.toContain('2500');
    expect(prompt).not.toContain('user1');
    // Must appear — the anonymized shape:
    expect(prompt).toContain('"totalHoldings":2');
    expect(prompt).toContain('"riskAppetite":"moderate"');
    expect(prompt).toContain('Energy'); // sector NAME is safe (not a value)
  });

  it('throws ValidationError instead of calling Gemini when the user has no holdings', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.portfolioService.getHoldings.mockResolvedValue([]);
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0 });

    const service = makeService(mocks);
    await expect(service.analyzePortfolio('user1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.geminiAdapter.generateJSON).not.toHaveBeenCalled();
  });

  it('propagates RateLimitError from the quota check without calling Gemini', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.portfolioService.getHoldings.mockResolvedValue(REAL_HOLDINGS);
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 1, currentValue: 1, pnl: 0, pnlPct: 0 });
    mocks.aiUsageService.checkAndIncrement.mockRejectedValue(Object.assign(new Error('limit'), { code: 'TOO_MANY_REQUESTS' }));

    const service = makeService(mocks);
    await expect(service.analyzePortfolio('user1')).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    expect(mocks.geminiAdapter.generateJSON).not.toHaveBeenCalled();
  });

  it('turns a raw Gemini/upstream failure into a friendly ServiceUnavailableError (NFR-REL-02) when BOTH providers fail', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.portfolioService.getHoldings.mockResolvedValue(REAL_HOLDINGS);
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 1, currentValue: 1, pnl: 0, pnlPct: 0 });
    mocks.geminiAdapter.generateJSON.mockRejectedValue(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'));
    mocks.groqAdapter.generateJSON.mockRejectedValue(new Error('groq also down'));

    const service = makeService(mocks);
    await expect(service.analyzePortfolio('user1')).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      statusCode: 503,
    });
    // The raw upstream error text must never reach the thrown error's message.
    await expect(service.analyzePortfolio('user1')).rejects.not.toMatchObject({
      message: expect.stringContaining('UNAVAILABLE'),
    });
  });
});

describe('AIService.analyzeStock', () => {
  const REAL_SIGNAL = {
    signal: 'BUY',
    indicators: { rsi: 28.4, macd: 5.2, macdSignal: 3.1, ma20: 2950, ma50: 2900, volumeSpike: true },
  };
  const REAL_FUNDAMENTALS = { pe: 24.5, eps: 102.3, marketCap: 1800000000000, high52w: 3200, low52w: 2400, dividendYield: 0.012 };

  it('passes only already-computed technical/fundamental numbers to the AI provider — never raw ticker context beyond what was asked', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.signalService.getSignal.mockResolvedValue(REAL_SIGNAL);
    mocks.stockService.getFundamentals.mockResolvedValue(REAL_FUNDAMENTALS);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3010 });
    mocks.geminiAdapter.generateJSON.mockResolvedValue({
      fundamentalSummary: 'Reasonably valued.', technicalSummary: 'Oversold, showing strength.', overallTake: 'Worth a closer look.',
    });

    const service = makeService(mocks);
    const result = await service.analyzeStock('user1', 'RELIANCE.NS');

    expect(mocks.signalService.getSignal).toHaveBeenCalledWith('RELIANCE.NS');
    expect(mocks.stockService.getFundamentals).toHaveBeenCalledWith('RELIANCE.NS');
    const [prompt] = mocks.geminiAdapter.generateJSON.mock.calls[0];
    expect(prompt).toContain('"rsi":28'); // rounded
    expect(prompt).toContain('"peRatio":24.5');
    expect(result.ticker).toBe('RELIANCE.NS');
    expect(result.currentPrice).toBe(3010);
    expect(result.technical.signal).toBe('BUY');
    expect(result.fundamentalSummary).toBe('Reasonably valued.');
  });

  it('converts marketCap to crores and dividendYield to a percentage', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.signalService.getSignal.mockResolvedValue(REAL_SIGNAL);
    mocks.stockService.getFundamentals.mockResolvedValue(REAL_FUNDAMENTALS);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3010 });
    mocks.geminiAdapter.generateJSON.mockResolvedValue({ fundamentalSummary: 'x', technicalSummary: 'y', overallTake: 'z' });

    const service = makeService(mocks);
    const result = await service.analyzeStock('user1', 'RELIANCE.NS');

    expect(result.fundamentals.marketCapCr).toBe(180000); // 1.8e12 / 1e7
    expect(result.fundamentals.dividendYieldPct).toBe(1.2);
  });

  it('counts against the user\'s 30/day AI quota', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.signalService.getSignal.mockResolvedValue(REAL_SIGNAL);
    mocks.stockService.getFundamentals.mockResolvedValue(REAL_FUNDAMENTALS);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3010 });
    mocks.aiUsageService.checkAndIncrement.mockRejectedValue(Object.assign(new Error('limit'), { code: 'TOO_MANY_REQUESTS' }));

    const service = makeService(mocks);
    await expect(service.analyzeStock('user1', 'RELIANCE.NS')).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    expect(mocks.geminiAdapter.generateJSON).not.toHaveBeenCalled();
  });

  it('turns a raw upstream failure into a friendly ServiceUnavailableError when BOTH providers fail', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.signalService.getSignal.mockResolvedValue(REAL_SIGNAL);
    mocks.stockService.getFundamentals.mockResolvedValue(REAL_FUNDAMENTALS);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3010 });
    mocks.geminiAdapter.generateJSON.mockRejectedValue(new Error('raw upstream text'));
    mocks.groqAdapter.generateJSON.mockRejectedValue(new Error('raw upstream text'));

    const service = makeService(mocks);
    await expect(service.analyzeStock('user1', 'RELIANCE.NS')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });
});

describe('AIService.getExpenseSuggestions', () => {
  it('sends category totals and rounded income, never the raw description of any transaction', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.expenseService.getSummary.mockResolvedValue({
      thisMonth: 12000, lastMonth: 10000,
      byCategory: { 'Food & Dining': 6000, Transport: 3000 },
      topCategories: [],
    });
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 0, portfolioValue: 0, thisMonthExpenses: 12000, thisMonthIncome: 75432,
      cashFlowChart: [], portfolioPnL: { invested: 0, current: 0, pnl: 0, pnlPct: 0 },
    });
    mocks.geminiAdapter.generateJSON.mockResolvedValue({ suggestions: ['a', 'b', 'c'] });

    const service = makeService(mocks);
    const result = await service.getExpenseSuggestions('user1');

    expect(result).toEqual(['a', 'b', 'c']);
    const [prompt] = mocks.geminiAdapter.generateJSON.mock.calls[0];
    expect(prompt).toContain('"Food & Dining":6000');
    expect(prompt).toContain('"totalMonthlyIncome":75000'); // rounded to nearest 1000 — ballpark only
    expect(prompt).not.toContain('75432'); // exact figure never sent
  });
});

describe('AIService.chatWithAdvisor', () => {
  it('builds a system instruction from the deterministic analytics engine, not raw ad-hoc aggregation', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({ reply: 'Here is my advice.', action: null });

    const service = makeService(mocks);
    const history = [{ role: 'user', text: 'hi' }];
    const result = await service.chatWithAdvisor('user1', 'What should I do?', history);

    expect(result).toEqual({ reply: 'Here is my advice.', action: null });
    const [sentHistory, sentMessage, systemInstruction] = mocks.geminiAdapter.sendChatMessageJSON.mock.calls[0];
    expect(sentHistory).toBe(history);
    expect(sentMessage).toBe('What should I do?');
    // Deterministic facts from the analytics engine — safe, expected to appear:
    expect(systemInstruction).toContain('Financial Health Score is 72/100');
    expect(systemInstruction).toContain('diversification sub-score is 65/100');
    expect(systemInstruction).toContain('Food & Dining');
    // Never appears — raw identifiers:
    expect(systemInstruction).not.toContain('riiju@example.com');
    expect(systemInstruction).not.toContain('user1');
    // No portfolio/dashboard ad-hoc aggregation dependency anymore:
    expect(mocks.portfolioService.getSummary).not.toHaveBeenCalled();
    expect(mocks.dashboardService.getSummary).not.toHaveBeenCalled();
    expect(mocks.actionService.propose).not.toHaveBeenCalled();
  });

  it('handles a user with no investments (diversification not applicable) without crashing', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue({
      ...REAL_HEALTH_SCORE, subScores: { ...REAL_HEALTH_SCORE.subScores, diversification: null },
    });
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue({ ...REAL_SPENDING_BREAKDOWN, categories: [] });
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({ reply: 'ok', action: null });

    const service = makeService(mocks);
    await service.chatWithAdvisor('user1', 'hi', []);

    const [, , systemInstruction] = mocks.geminiAdapter.sendChatMessageJSON.mock.calls[0];
    expect(systemInstruction).toContain('not applicable yet');
  });

  it('delegates a chat-proposed adjust_budget_limit action to actionService.propose and returns it', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: "I'll set your Food & Dining budget to ₹7,000.",
      action: { type: 'adjust_budget_limit', params: { category: 'Food & Dining', newLimit: 7000 } },
    });
    const proposedLog = { _id: 'log1', status: 'proposed', humanReadable: 'Change your Food & Dining budget...' };
    mocks.actionService.propose.mockResolvedValue(proposedLog);

    const service = makeService(mocks);
    const result = await service.chatWithAdvisor('user1', 'Set my food budget to 7000', []);

    expect(mocks.actionService.propose).toHaveBeenCalledWith('user1', 'adjust_budget_limit', { category: 'Food & Dining', newLimit: 7000 });
    expect(result.action).toBe(proposedLog);
    expect(result.reply).toBe("I'll set your Food & Dining budget to ₹7,000.");
  });

  it('delegates a chat-proposed add_transaction action to actionService.propose', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: "I'll add that expense for you.",
      action: { type: 'add_transaction', params: { type: 'expense', amount: 500, category: 'Food & Dining', description: 'Lunch' } },
    });
    const proposedLog = { _id: 'log3', status: 'proposed', humanReadable: 'Add an expense of ₹500...' };
    mocks.actionService.propose.mockResolvedValue(proposedLog);

    const service = makeService(mocks);
    const result = await service.chatWithAdvisor('user1', 'Add ₹500 for lunch under Food & Dining', []);

    expect(mocks.actionService.propose).toHaveBeenCalledWith('user1', 'add_transaction', {
      type: 'expense', amount: 500, category: 'Food & Dining', description: 'Lunch',
    });
    expect(result.action).toBe(proposedLog);
  });

  it('delegates a chat-proposed create_goal action to actionService.propose', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: "I'll create that goal for you.",
      action: { type: 'create_goal', params: { name: 'Laptop', targetAmount: 80000 } },
    });
    mocks.actionService.propose.mockResolvedValue({ _id: 'log2', status: 'proposed' });

    const service = makeService(mocks);
    const result = await service.chatWithAdvisor('user1', 'Create a goal for a laptop, 80000', []);

    expect(mocks.actionService.propose).toHaveBeenCalledWith('user1', 'create_goal', { name: 'Laptop', targetAmount: 80000 });
    expect(result.action).toEqual({ _id: 'log2', status: 'proposed' });
  });

  it('never proposes update_goal or delete_duplicate_transaction from chat — Gemini has no real id to give it', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: 'Sure, updating your goal.',
      action: { type: 'update_goal', params: { goalId: 'hallucinated-id', updates: { targetAmount: 1 } } },
    });

    const service = makeService(mocks);
    const result = await service.chatWithAdvisor('user1', 'Change my goal', []);

    expect(mocks.actionService.propose).not.toHaveBeenCalled();
    expect(result.action).toBeNull();
    expect(result.reply).toBe('Sure, updating your goal.'); // still replies in plain text
  });

  it('degrades to a plain reply (no action) when actionService.propose rejects an invalid proposal', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: "I'll adjust that budget.",
      action: { type: 'adjust_budget_limit', params: { category: 'Not A Real Category', newLimit: 5000 } },
    });
    mocks.actionService.propose.mockRejectedValue(Object.assign(new Error('Invalid category'), { code: 'VALIDATION_ERROR' }));

    const service = makeService(mocks);
    const result = await service.chatWithAdvisor('user1', 'Set my imaginary budget', []);

    expect(result.action).toBeNull();
    expect(result.reply).toBe("I'll adjust that budget.");
  });
});

describe('AIService.categorizeExpense', () => {
  it('delegates to the injected gemini categorizer without double-counting quota', async () => {
    const mocks = makeMocks();
    mocks.geminiCategorizer.categorize.mockResolvedValue('Health');

    const service = makeService(mocks);
    const result = await service.categorizeExpense('Apollo Pharmacy', 'user1');

    expect(result).toBe('Health');
    expect(mocks.geminiCategorizer.categorize).toHaveBeenCalledWith('Apollo Pharmacy', 'user1');
    expect(mocks.aiUsageService.checkAndIncrement).not.toHaveBeenCalled(); // strategy already checks it internally
  });
});

describe('AIService.getFinancialBrief', () => {
  it('returns the cached brief without calling Gemini or the analytics engine when already generated today', async () => {
    const mocks = makeMocks();
    const cachedBrief = { netWorth: { current: 1, changePct: 1 }, healthScore: { current: 1, explanation: 'x' }, savingsRate: { current: 1, delta: 1 }, greeting: 'hi', highlights: [] };
    mocks.aiInsightCacheRepo.findByUserDate.mockResolvedValue({ insights: cachedBrief });

    const service = makeService(mocks);
    const result = await service.getFinancialBrief('user1');

    expect(result).toEqual(cachedBrief);
    expect(mocks.geminiAdapter.generateJSON).not.toHaveBeenCalled();
    expect(mocks.aiUsageService.checkAndIncrement).not.toHaveBeenCalled();
    expect(mocks.analyticsService.getHealthScore).not.toHaveBeenCalled();
  });

  it('never sends raw category deltas\' underlying merchant/transaction data or PII to Gemini — only the aggregated analytics-engine facts', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.aiInsightCacheRepo.findByUserDate.mockResolvedValue(null);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getNetWorthChange.mockResolvedValue(REAL_NET_WORTH_CHANGE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.goalService.getGoals.mockResolvedValue([{ status: 'on_track' }, { status: 'behind' }]);
    mocks.geminiAdapter.generateJSON.mockResolvedValue({
      greeting: 'Good morning, your net worth is up!',
      highlights: [{ tone: 'praise', title: 'Nice', body: 'Savings rate improved' }],
    });

    const service = makeService(mocks);
    await service.getFinancialBrief('user1');

    const [prompt] = mocks.geminiAdapter.generateJSON.mock.calls[0];
    // Must NEVER appear — raw identifiers, userId, or a merchant name:
    expect(prompt).not.toContain('user1');
    expect(prompt).not.toContain('riiju@example.com');
    // Must appear — the anonymized, already-deterministic facts:
    expect(prompt).toContain('"healthScore":72');
    expect(prompt).toContain('"netWorthChangePct":10');
    expect(prompt).toContain('"savingsRatePct":45');
    expect(prompt).toContain('Food & Dining');
    expect(prompt).toContain('"goalsOnTrack":1');
    expect(prompt).toContain('"goalsTotal":2');
  });

  it('passes deterministic facts through to the response untouched by Gemini, combined with its narrative', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.aiInsightCacheRepo.findByUserDate.mockResolvedValue(null);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getNetWorthChange.mockResolvedValue(REAL_NET_WORTH_CHANGE);
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.generateJSON.mockResolvedValue({
      greeting: 'Good morning!',
      highlights: [{ tone: 'praise', title: 'Nice', body: 'Great job' }],
    });

    const service = makeService(mocks);
    const result = await service.getFinancialBrief('user1');

    // The score/deltas are Sprint 5's own numbers, verbatim — Gemini never touches them.
    expect(result.healthScore.current).toBe(72);
    expect(result.netWorth.changePct).toBe(10);
    expect(result.savingsRate.current).toBe(45);
    expect(result.greeting).toBe('Good morning!');
    expect(result.highlights).toEqual([{ tone: 'praise', title: 'Nice', body: 'Great job' }]);
    expect(mocks.aiInsightCacheRepo.upsert).toHaveBeenCalledWith('user1', expect.any(String), result);
  });

  it('never invents a net worth trend when there is no prior snapshot yet (changePct null)', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue(REAL_USER);
    mocks.aiInsightCacheRepo.findByUserDate.mockResolvedValue(null);
    mocks.analyticsService.getHealthScore.mockResolvedValue(REAL_HEALTH_SCORE);
    mocks.analyticsService.getNetWorthChange.mockResolvedValue({ netWorth: 100000, previousNetWorth: null, change: null, changePct: null, message: 'Not enough history yet.' });
    mocks.analyticsService.getSpendingBreakdown.mockResolvedValue(REAL_SPENDING_BREAKDOWN);
    mocks.geminiAdapter.generateJSON.mockResolvedValue({ greeting: 'Good morning!', highlights: [] });

    const service = makeService(mocks);
    const result = await service.getFinancialBrief('user1');

    expect(result.netWorth.changePct).toBeNull();
    const [prompt] = mocks.geminiAdapter.generateJSON.mock.calls[0];
    expect(prompt).toContain('"netWorthChangePct":null');
  });
});
