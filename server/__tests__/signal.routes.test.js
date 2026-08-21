const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let signalService;
let realStockService;
let realGeminiAdapter;

// 80 rising days → RSI/MA20/MA50/MACD all resolve, sustained-uptrend indicators.
function risingHistory(days = 80) {
  return Array.from({ length: days }, (_, i) => ({
    date: new Date(2026, 0, i + 1),
    close: 100 + i * 2,
    volume: 100000,
  }));
}

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  signalService = require('../services/signal.service');
  realStockService = signalService.stockService;
  realGeminiAdapter = signalService.geminiAdapter;
  signalService.stockService = {
    getPriceHistory: jest.fn().mockResolvedValue(risingHistory()),
    getPriceHistoryRange: jest.fn().mockResolvedValue(risingHistory()),
  };
  signalService.geminiAdapter = { generateText: jest.fn().mockResolvedValue('Momentum looks strong.') };
});

afterEach(async () => {
  jest.clearAllMocks();
  signalService.stockService.getPriceHistory.mockResolvedValue(risingHistory());
  signalService.stockService.getPriceHistoryRange.mockResolvedValue(risingHistory());
  signalService.geminiAdapter.generateText.mockResolvedValue('Momentum looks strong.');
  await clearTestDB();
});

afterAll(async () => {
  signalService.stockService = realStockService;
  signalService.geminiAdapter = realGeminiAdapter;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('GET /api/v1/signals', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/signals');
    expect(res.status).toBe(401);
  });

  it('returns an empty list when the watchlist is empty', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/signals');
    expect(res.status).toBe(200);
    expect(res.body.data.signals).toEqual([]);
  });

  it('generates a signal for every watchlist ticker', async () => {
    const agent = await registerAndLogin('b@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'RELIANCE.NS', name: 'Reliance' });

    const res = await agent.get('/api/v1/signals');
    expect(res.status).toBe(200);
    expect(res.body.data.signals).toHaveLength(1);
    expect(res.body.data.signals[0].ticker).toBe('RELIANCE.NS');
    expect(['BUY', 'SELL', 'HOLD']).toContain(res.body.data.signals[0].signal);
  });
});

describe('GET /api/v1/signals/:ticker', () => {
  it('rejects an invalid ticker format', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.get('/api/v1/signals/not-a-ticker!!');
    expect(res.status).toBe(400);
  });

  it('generates and caches a signal for a single ticker', async () => {
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.get('/api/v1/signals/TCS.NS');
    expect(res.status).toBe(200);
    expect(res.body.data.signal.ticker).toBe('TCS.NS');
    expect(signalService.stockService.getPriceHistory).toHaveBeenCalledTimes(1);

    // Second request for the same ticker should hit the 15-min cache, not refetch.
    await agent.get('/api/v1/signals/TCS.NS');
    expect(signalService.stockService.getPriceHistory).toHaveBeenCalledTimes(1);
  });
});

describe('GET /api/v1/signals/track-record', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/signals/track-record');
    expect(res.status).toBe(401);
  });

  it('aggregates real recorded SignalHistory rows per horizon', async () => {
    const agent = await registerAndLogin('e@example.com');
    // SignalHistory is shared/ticker-keyed, not user-scoped — seeded directly
    // via the model (same pattern Sprint 5's tests use for NetWorthSnapshot),
    // since naturally driving a BUY/SELL through generateSignal's full
    // indicator pipeline needs a studied fixture, not this file's generic
    // rising-history mock.
    const SignalHistory = require('../models/SignalHistory.model');
    await SignalHistory.create([
      { ticker: 'RELIANCE.NS', signal: 'BUY', priceAtGeneration: 2500, forwardReturn1d: 1.2, forwardReturn5d: 3.1 },
      { ticker: 'TCS.NS', signal: 'SELL', priceAtGeneration: 3400, forwardReturn1d: -0.8, forwardReturn5d: null },
    ]);

    const res = await agent.get('/api/v1/signals/track-record');
    expect(res.status).toBe(200);
    expect(res.body.data['1d'].sampleSize).toBe(2);
    expect(res.body.data['5d'].sampleSize).toBe(1);
    expect(res.body.data['20d'].sampleSize).toBe(0);
  });
});

describe('POST /api/v1/signals/backtest', () => {
  // Same studied 51-day fixture used in signal.service.test.js/backtestEngine.test.js —
  // resolves to a real SELL through the full indicator pipeline.
  const SELL_SIGNAL_CLOSES = [202.27, 202.71, 203.63, 204.79, 207.5, 209.46, 210.85, 209.86, 210.48, 211.42, 210.71, 213.5, 213.63, 215.69, 215.87, 215.98, 215.75, 217.86, 217.62, 217, 218.06, 220.77, 222.08, 223.75, 222.94, 225.72, 227.5, 230.44, 232.53, 235.86, 239.18, 241.23, 241.81, 243.49, 243.68, 245.57, 245.44, 246.8, 248.55, 250.67, 249.55, 248.96, 248.83, 249.67, 249.38, 249.4, 248.66, 248.03, 247.69, 247.36, 246.5];

  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/api/v1/signals/backtest')
      .send({ ticker: 'RELIANCE.NS', startDate: '2026-01-01', endDate: '2026-03-01' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when endDate is not after startDate', async () => {
    const agent = await registerAndLogin('f@example.com');
    const res = await agent
      .post('/api/v1/signals/backtest')
      .send({ ticker: 'RELIANCE.NS', startDate: '2026-03-01', endDate: '2026-01-01' });
    expect(res.status).toBe(400);
  });

  it('returns a real simulated trade log for a valid range', async () => {
    const agent = await registerAndLogin('g@example.com');
    signalService.stockService.getPriceHistoryRange.mockResolvedValue(
      SELL_SIGNAL_CLOSES.map((close, i) => ({ date: new Date(2026, 0, i + 1), close }))
    );

    const res = await agent
      .post('/api/v1/signals/backtest')
      .send({ ticker: 'RELIANCE.NS', startDate: '2026-01-01', endDate: '2026-03-01' });

    expect(res.status).toBe(200);
    expect(res.body.data.trades.length).toBeGreaterThan(0);
    expect(res.body.data.trades[0].signal).toBe('SELL');
    expect(res.body.data.summary).toHaveProperty('totalTrades');
  });
});
