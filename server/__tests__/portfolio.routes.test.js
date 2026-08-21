const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let portfolioService;
let realStockService;

// Route tests hit the real Express app, but must not make live Yahoo Finance /
// Alpha Vantage network calls — swap the singleton's stockService dependency for
// a deterministic fake for the duration of this file, restore it after.
const FAKE_PRICES = { 'RELIANCE.NS': 3000, 'INFY.NS': 600 };

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  portfolioService = require('../services/portfolio.service');
  realStockService = portfolioService.stockService;
  portfolioService.stockService = {
    getCurrentPrice: jest.fn((ticker) => Promise.resolve({ price: FAKE_PRICES[ticker] ?? 2500 })),
    getMutualFundNAV: jest.fn(() => Promise.resolve({ price: 45.67, change: null, changePercent: null, currency: 'INR' })),
    getPriceHistory: jest.fn(() => Promise.resolve([{ close: 20000 }, { close: 21000 }])), // +5%
  };
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  portfolioService.stockService = realStockService;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

const validHolding = {
  ticker: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance Industries', quantity: 10, avgBuyPrice: 2500,
};

describe('POST /api/v1/portfolio', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/portfolio').send(validHolding);
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid ticker', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/portfolio').send({ ...validHolding, ticker: 'not a ticker!' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a holding for the authenticated user', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/portfolio').send(validHolding);

    expect(res.status).toBe(201);
    expect(res.body.data.holding.ticker).toBe('RELIANCE.NS');
    expect(res.body.data.holding.transactions).toHaveLength(1);
  });
});

describe('GET /api/v1/portfolio', () => {
  it('only returns the requesting user\'s holdings (IDOR check), with live prices injected', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/portfolio').send(validHolding);

    const resB = await agentB.get('/api/v1/portfolio');
    expect(resB.body.data.holdings).toHaveLength(0);

    const resA = await agentA.get('/api/v1/portfolio');
    expect(resA.body.data.holdings).toHaveLength(1);
    expect(resA.body.data.holdings[0].currentPrice).toBe(3000);
    expect(resA.body.data.holdings[0].currentValue).toBe(30000);
  });
});

describe('PUT /api/v1/portfolio/:id and DELETE /api/v1/portfolio/:id', () => {
  it('returns 404 when trying to modify another user\'s holding', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    const created = await agentA.post('/api/v1/portfolio').send(validHolding);
    const holdingId = created.body.data.holding._id;

    const updateRes = await agentB.put(`/api/v1/portfolio/${holdingId}`).send({ quantity: 99 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/portfolio/${holdingId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own holding', async () => {
    const agent = await registerAndLogin('g@example.com');
    const created = await agent.post('/api/v1/portfolio').send(validHolding);
    const holdingId = created.body.data.holding._id;

    const updateRes = await agent.put(`/api/v1/portfolio/${holdingId}`).send({ quantity: 15 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.holding.quantity).toBe(15);

    const deleteRes = await agent.delete(`/api/v1/portfolio/${holdingId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/portfolio');
    expect(listRes.body.data.holdings).toHaveLength(0);
  });
});

describe('GET /api/v1/portfolio/summary', () => {
  it('computes invested/current/pnl using live prices across all holdings', async () => {
    const agent = await registerAndLogin('h@example.com');
    await agent.post('/api/v1/portfolio').send(validHolding); // 10 * avg 2500, current 3000
    await agent.post('/api/v1/portfolio').send({ ...validHolding, ticker: 'INFY.NS', quantity: 5, avgBuyPrice: 1000 }); // 5 * avg 1000, current 600

    const res = await agent.get('/api/v1/portfolio/summary');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ invested: 30000, currentValue: 33000, pnl: 3000, pnlPct: 10, holdingsCount: 2 });
  });
});

describe('GET /api/v1/portfolio/health', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/portfolio/health');
    expect(res.status).toBe(401);
  });

  it('returns null overall with a message for a user with no holdings', async () => {
    const agent = await registerAndLogin('i@example.com');
    const res = await agent.get('/api/v1/portfolio/health');
    expect(res.status).toBe(200);
    expect(res.body.data.overall).toBeNull();
  });

  it('returns a real 0-100 score once the user has a holding', async () => {
    const agent = await registerAndLogin('j@example.com');
    await agent.post('/api/v1/portfolio').send(validHolding);

    const res = await agent.get('/api/v1/portfolio/health');
    expect(res.status).toBe(200);
    expect(typeof res.body.data.overall).toBe('number');
    expect(res.body.data.subScores).toHaveProperty('diversification');
    expect(res.body.data.subScores).toHaveProperty('performance');
    expect(res.body.data.subScores).toHaveProperty('risk');
  });
});

describe('GET /api/v1/portfolio/benchmark', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/portfolio/benchmark');
    expect(res.status).toBe(401);
  });

  it('computes alpha as portfolio return minus NIFTY50 return', async () => {
    const agent = await registerAndLogin('k@example.com');
    await agent.post('/api/v1/portfolio').send(validHolding); // avg 2500 -> current 3000 = +20%

    const res = await agent.get('/api/v1/portfolio/benchmark');
    expect(res.status).toBe(200);
    expect(res.body.data.portfolioReturnPct).toBe(20);
    expect(res.body.data.benchmarkReturnPct).toBe(5);
    expect(res.body.data.alpha).toBe(15);
  });
});

describe('POST /api/v1/portfolio/import-csv', () => {
  const ZERODHA_CSV = [
    'Instrument,Qty.,Avg. cost,LTP,Invested,Cur. val,P&L,Net chg.,Day chg.',
    'RELIANCE,10,2500.5,2950.75,25005,29507.5,4502.5,18.02%,0.45%',
    'TCS,5,3200,3450.2,16000,17251,1251,7.82%,-0.12%',
  ].join('\n');

  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/api/v1/portfolio/import-csv')
      .attach('file', Buffer.from(ZERODHA_CSV), { filename: 'holdings.csv', contentType: 'text/csv' });
    expect(res.status).toBe(401);
  });

  it('returns 400 for an unrecognized CSV format', async () => {
    const agent = await registerAndLogin('l@example.com');
    const res = await agent
      .post('/api/v1/portfolio/import-csv')
      .attach('file', Buffer.from('not,a,zerodha,export'), { filename: 'bad.csv', contentType: 'text/csv' });
    expect(res.status).toBe(400);
  });

  it('imports new holdings and skips a ticker that already exists, then shows up in the holdings list', async () => {
    const agent = await registerAndLogin('m@example.com');
    await agent.post('/api/v1/portfolio').send({ ...validHolding, ticker: 'TCS.NS' });

    const res = await agent
      .post('/api/v1/portfolio/import-csv')
      .attach('file', Buffer.from(ZERODHA_CSV), { filename: 'holdings.csv', contentType: 'text/csv' });

    expect(res.status).toBe(200);
    expect(res.body.data.imported).toHaveLength(1);
    expect(res.body.data.imported[0].ticker).toBe('RELIANCE.NS');
    expect(res.body.data.skipped).toEqual([{ ticker: 'TCS.NS', reason: 'already in your portfolio' }]);

    const holdingsRes = await agent.get('/api/v1/portfolio');
    expect(holdingsRes.body.data.holdings).toHaveLength(2);
  });
});
