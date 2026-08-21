const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let aiService;
let aiProviderService;
let realGeminiAdapter;
let realCategorizerAdapter;
let realProviderGeminiAdapter;
let realProviderGroqAdapter;
let realSignalService;
let realStockService;

// Stock analysis pulls real technical/fundamental data via signalService/
// stockService — faked here the same way the AI adapters are, so this file
// never makes a live Yahoo Finance call in tests.
const fakeSignalService = {
  getSignal: jest.fn().mockResolvedValue({
    signal: 'BUY',
    indicators: { rsi: 28, macd: 5, macdSignal: 3, ma20: 2950, ma50: 2900, volumeSpike: true },
  }),
};
const fakeStockService = {
  getFundamentals: jest.fn().mockResolvedValue({ pe: 24.5, eps: 102.3, marketCap: 1800000000000, high52w: 3200, low52w: 2400, dividendYield: 0.012 }),
  getCurrentPrice: jest.fn().mockResolvedValue({ price: 3010 }),
};

const fakeGeminiAdapter = {
  generateJSON: jest.fn(),
  generateText: jest.fn(),
  sendChatMessage: jest.fn(),
  sendChatMessageJSON: jest.fn(),
};

// Sprint 5 — every AI call now goes through aiProviderService.getOrderedProviders(),
// not aiService.geminiAdapter directly, so the fake has to be swapped in there
// too (monkey-patching aiService.geminiAdapter alone no longer has any effect
// on what #callAI actually invokes).
const fakeGroqAdapter = {
  generateJSON: jest.fn(),
  generateText: jest.fn(),
  sendChatMessage: jest.fn(),
  sendChatMessageJSON: jest.fn(),
};

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  aiService = require('../services/ai.service');
  aiProviderService = require('../services/aiProvider.service');
  realGeminiAdapter = aiService.geminiAdapter;
  realCategorizerAdapter = aiService.geminiCategorizer.geminiAdapter;
  realProviderGeminiAdapter = aiProviderService.adapters.gemini;
  realProviderGroqAdapter = aiProviderService.adapters.groq;
  realSignalService = aiService.signalService;
  realStockService = aiService.stockService;
  aiService.geminiAdapter = fakeGeminiAdapter;
  aiService.geminiCategorizer.geminiAdapter = fakeGeminiAdapter;
  aiProviderService.adapters.gemini = fakeGeminiAdapter;
  aiProviderService.adapters.groq = fakeGroqAdapter;
  aiService.signalService = fakeSignalService;
  aiService.stockService = fakeStockService;
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  aiService.geminiAdapter = realGeminiAdapter;
  aiService.geminiCategorizer.geminiAdapter = realCategorizerAdapter;
  aiProviderService.adapters.gemini = realProviderGeminiAdapter;
  aiProviderService.adapters.groq = realProviderGroqAdapter;
  aiService.signalService = realSignalService;
  aiService.stockService = realStockService;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('POST /api/v1/ai/portfolio-analysis', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/ai/portfolio-analysis');
    expect(res.status).toBe(401);
  });

  it('returns 400 when the user has no holdings', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/ai/portfolio-analysis');
    expect(res.status).toBe(400);
    expect(fakeGeminiAdapter.generateJSON).not.toHaveBeenCalled();
  });

  it('returns the analysis for a user with holdings', async () => {
    const agent = await registerAndLogin('b@example.com');
    await agent.post('/api/v1/portfolio').send({
      ticker: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance', quantity: 10, avgBuyPrice: 2500,
    });
    fakeGeminiAdapter.generateJSON.mockResolvedValue({ analysis: 'Well diversified', suggestion: 'Add more sectors' });

    const res = await agent.post('/api/v1/ai/portfolio-analysis');
    expect(res.status).toBe(200);
    expect(res.body.data.analysis).toBe('Well diversified');
  });
});

describe('POST /api/v1/ai/categorize-expense', () => {
  it('returns 400 for an empty description', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.post('/api/v1/ai/categorize-expense').send({ description: '' });
    expect(res.status).toBe(400);
  });

  it('returns the category Gemini suggests', async () => {
    const agent = await registerAndLogin('d@example.com');
    fakeGeminiAdapter.generateJSON.mockResolvedValue({ category: 'Transport' });

    const res = await agent.post('/api/v1/ai/categorize-expense').send({ description: 'Ola cab to office' });
    expect(res.status).toBe(200);
    expect(res.body.data.category).toBe('Transport');
  });
});

describe('POST /api/v1/ai/chat', () => {
  it('returns 400 for a message over 500 characters', async () => {
    const agent = await registerAndLogin('e@example.com');
    const res = await agent.post('/api/v1/ai/chat').send({ message: 'x'.repeat(501) });
    expect(res.status).toBe(400);
  });

  it('returns the reply and never leaks the user\'s email into the system instruction', async () => {
    const agent = await registerAndLogin('f@example.com');
    fakeGeminiAdapter.sendChatMessageJSON.mockResolvedValue({ reply: 'Here is some advice.', action: null });

    const res = await agent.post('/api/v1/ai/chat').send({ message: 'How am I doing?' });
    expect(res.status).toBe(200);
    expect(res.body.data.reply).toBe('Here is some advice.');
    expect(res.body.data.action).toBeNull();

    const [, , systemInstruction] = fakeGeminiAdapter.sendChatMessageJSON.mock.calls[0];
    expect(systemInstruction).not.toContain('f@example.com');
  });

  it('accepts a prior AI reply over 500 chars echoed back as history (multi-turn regression)', async () => {
    const agent = await registerAndLogin('f2@example.com');
    fakeGeminiAdapter.sendChatMessageJSON.mockResolvedValue({ reply: 'Second reply.', action: null });
    const longPriorReply = 'x'.repeat(600); // a real model turn can exceed 500 chars

    const res = await agent.post('/api/v1/ai/chat').send({
      message: 'Follow-up question',
      history: [
        { role: 'user', text: 'First question' },
        { role: 'model', text: longPriorReply },
      ],
    });
    expect(res.status).toBe(200);
    expect(res.body.data.reply).toBe('Second reply.');
  });

  it('proposes a real AI Action (via actionService) when Gemini responds with an actionable request', async () => {
    const agent = await registerAndLogin('f3@example.com');
    fakeGeminiAdapter.sendChatMessageJSON.mockResolvedValue({
      reply: "I'll set your Shopping budget to ₹3,000.",
      action: { type: 'adjust_budget_limit', params: { category: 'Shopping', newLimit: 3000 } },
    });

    const res = await agent.post('/api/v1/ai/chat').send({ message: 'Set my shopping budget to 3000' });
    expect(res.status).toBe(200);
    expect(res.body.data.action.status).toBe('proposed');
    expect(res.body.data.action.humanReadable).toMatch(/Shopping/);

    // Still just a proposal — confirming it is a separate explicit step.
    const budgets = await agent.get('/api/v1/expenses/budgets');
    expect(budgets.body.data.budgets).toHaveLength(0);
  });
});

describe('POST /api/v1/ai/chat/compare', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/ai/chat/compare').send({ message: 'How am I doing?' });
    expect(res.status).toBe(401);
  });

  it('returns both providers\' replies side by side', async () => {
    const agent = await registerAndLogin('compare1@example.com');
    fakeGeminiAdapter.sendChatMessage.mockResolvedValue('Gemini says: looking good.');
    fakeGroqAdapter.sendChatMessage.mockResolvedValue('Groq says: looking good too.');

    const res = await agent.post('/api/v1/ai/chat/compare').send({ message: 'How am I doing?' });
    expect(res.status).toBe(200);
    expect(res.body.data.results).toEqual(
      expect.arrayContaining([
        { provider: 'gemini', reply: 'Gemini says: looking good.', error: null },
        { provider: 'groq', reply: 'Groq says: looking good too.', error: null },
      ])
    );
  });

  it('returns the working provider\'s reply and an error for the one that fails', async () => {
    const agent = await registerAndLogin('compare2@example.com');
    fakeGeminiAdapter.sendChatMessage.mockResolvedValue('Gemini reply.');
    fakeGroqAdapter.sendChatMessage.mockRejectedValue(new Error('Groq is down'));

    const res = await agent.post('/api/v1/ai/chat/compare').send({ message: 'How am I doing?' });
    expect(res.status).toBe(200);
    const geminiResult = res.body.data.results.find((r) => r.provider === 'gemini');
    const groqResult = res.body.data.results.find((r) => r.provider === 'groq');
    expect(geminiResult).toEqual({ provider: 'gemini', reply: 'Gemini reply.', error: null });
    expect(groqResult.reply).toBeNull();
    expect(groqResult.error).toBeTruthy();
  });
});

describe('POST /api/v1/ai/stock-analysis/:ticker', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/ai/stock-analysis/RELIANCE.NS');
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid ticker format', async () => {
    const agent = await registerAndLogin('stock1@example.com');
    const res = await agent.post('/api/v1/ai/stock-analysis/not a ticker!!');
    expect(res.status).toBe(400);
  });

  it('returns a narrative built from real technical + fundamental data', async () => {
    const agent = await registerAndLogin('stock2@example.com');
    fakeGeminiAdapter.generateJSON.mockResolvedValue({
      fundamentalSummary: 'Reasonably valued.', technicalSummary: 'Momentum looks positive.', overallTake: 'Worth watching.',
    });

    const res = await agent.post('/api/v1/ai/stock-analysis/RELIANCE.NS');
    expect(res.status).toBe(200);
    expect(res.body.data.ticker).toBe('RELIANCE.NS');
    expect(res.body.data.fundamentalSummary).toBe('Reasonably valued.');
    expect(typeof res.body.data.currentPrice).toBe('number');
    expect(res.body.data.technical).toHaveProperty('signal');
  });
});

describe('GET /api/v1/ai/financial-brief', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/ai/financial-brief');
    expect(res.status).toBe(401);
  });

  it('generates once (grounded in real analytics), then serves the cached result on a second call', async () => {
    const agent = await registerAndLogin('g@example.com');
    fakeGeminiAdapter.generateJSON.mockResolvedValue({
      greeting: 'Good morning!',
      highlights: [{ tone: 'tip', title: 'Get started', body: 'Add an account to see your net worth.' }],
    });

    const first = await agent.get('/api/v1/ai/financial-brief');
    expect(first.status).toBe(200);
    expect(first.body.data.greeting).toBe('Good morning!');
    expect(first.body.data.healthScore.current).toBeGreaterThanOrEqual(0);
    expect(first.body.data.netWorth.changePct).toBeNull(); // brand-new user, no prior snapshot yet

    const second = await agent.get('/api/v1/ai/financial-brief');
    expect(second.body.data.greeting).toBe('Good morning!');
    expect(fakeGeminiAdapter.generateJSON).toHaveBeenCalledTimes(1); // second call hit the cache
  });
});

describe('AI daily rate limit', () => {
  // Uses /chat, not /categorize-expense — the categorization strategy
  // deliberately swallows RateLimitError and degrades to 'Other' (graceful
  // degradation, NFR-REL-02), so it never surfaces a 429 to the client by
  // design. /chat calls the quota check directly with no such fallback.
  it('returns 429 once the 30/day quota is exceeded', async () => {
    const agent = await registerAndLogin('h@example.com');
    fakeGeminiAdapter.sendChatMessageJSON.mockResolvedValue({ reply: 'reply', action: null });

    let lastStatus;
    for (let i = 0; i < 31; i += 1) {
      const res = await agent.post('/api/v1/ai/chat').send({ message: `question ${i}` });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  }, 20000);
});
