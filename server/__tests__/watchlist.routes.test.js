const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let watchlistService;
let realStockService;

const FAKE_PRICES = { 'RELIANCE.NS': 3000, 'TCS.NS': 3500 };

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  watchlistService = require('../services/watchlist.service');
  realStockService = watchlistService.stockService;
  watchlistService.stockService = {
    getCurrentPrice: jest.fn((ticker) => Promise.resolve({ price: FAKE_PRICES[ticker] ?? 1000, changePercent: 1 })),
  };
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  watchlistService.stockService = realStockService;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('GET /api/v1/watchlist', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/watchlist');
    expect(res.status).toBe(401);
  });

  it('returns an empty list for a new user', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/watchlist');
    expect(res.status).toBe(200);
    expect(res.body.data.stocks).toEqual([]);
  });
});

describe('POST /api/v1/watchlist', () => {
  it('rejects an invalid ticker format', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/watchlist').send({ ticker: 'not a ticker!', name: 'Bad' });
    expect(res.status).toBe(400);
  });

  it('adds a stock and it shows up with a live price on the next GET', async () => {
    const agent = await registerAndLogin('c@example.com');
    const addRes = await agent.post('/api/v1/watchlist').send({ ticker: 'reliance.ns', name: 'Reliance', exchange: 'NSE' });
    expect(addRes.status).toBe(201);

    const getRes = await agent.get('/api/v1/watchlist');
    expect(getRes.body.data.stocks).toHaveLength(1);
    expect(getRes.body.data.stocks[0].ticker).toBe('RELIANCE.NS'); // uppercased
    expect(getRes.body.data.stocks[0].currentPrice).toBe(3000);
  });

  it('rejects adding the same ticker twice', async () => {
    const agent = await registerAndLogin('d@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'TCS.NS', name: 'TCS' });
    const res = await agent.post('/api/v1/watchlist').send({ ticker: 'TCS.NS', name: 'TCS' });
    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/v1/watchlist/:ticker', () => {
  it('removes a stock from the watchlist', async () => {
    const agent = await registerAndLogin('e@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'TCS.NS', name: 'TCS' });

    const delRes = await agent.delete('/api/v1/watchlist/TCS.NS');
    expect(delRes.status).toBe(200);

    const getRes = await agent.get('/api/v1/watchlist');
    expect(getRes.body.data.stocks).toEqual([]);
  });
});

describe('PUT /api/v1/watchlist/:ticker/alert', () => {
  it('returns 404 when setting an alert on a ticker not in the watchlist', async () => {
    const agent = await registerAndLogin('f@example.com');
    const res = await agent.put('/api/v1/watchlist/TCS.NS/alert').send({ alertAbove: 4000 });
    expect(res.status).toBe(404);
  });

  it('sets an alert threshold and it triggers when price crosses it', async () => {
    const agent = await registerAndLogin('g@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'RELIANCE.NS', name: 'Reliance' });

    const alertRes = await agent.put('/api/v1/watchlist/RELIANCE.NS/alert').send({ alertAbove: 2900 });
    expect(alertRes.status).toBe(200);

    // FAKE_PRICES has RELIANCE.NS at 3000, above the 2900 threshold just set.
    const getRes = await agent.get('/api/v1/watchlist');
    expect(getRes.body.data.stocks[0].alertTriggered).toBe(true);
  });

  it('setting only one threshold does not wipe the other (partial-update regression)', async () => {
    const agent = await registerAndLogin('g2@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'RELIANCE.NS', name: 'Reliance' });
    await agent.put('/api/v1/watchlist/RELIANCE.NS/alert').send({ alertAbove: 3200, alertBelow: 2800 });

    // Update only alertAbove — alertBelow must be untouched, not silently nulled.
    await agent.put('/api/v1/watchlist/RELIANCE.NS/alert').send({ alertAbove: 3300 });

    const getRes = await agent.get('/api/v1/watchlist');
    expect(getRes.body.data.stocks[0].alertAbove).toBe(3300);
    expect(getRes.body.data.stocks[0].alertBelow).toBe(2800);
  });

  it('resets alertSentAt when a threshold changes, so a new threshold re-arms the email alert', async () => {
    // Regression coverage for Sprint 6's stockAlert email job — editing a
    // threshold after the old one already fired must not leave the stock
    // permanently "already sent" and silently unable to notify again.
    const Watchlist = require('../models/Watchlist.model');
    const agent = await registerAndLogin('g3@example.com');
    await agent.post('/api/v1/watchlist').send({ ticker: 'RELIANCE.NS', name: 'Reliance' });
    await agent.put('/api/v1/watchlist/RELIANCE.NS/alert').send({ alertAbove: 2900 });

    const me = await agent.get('/api/v1/auth/me');
    await Watchlist.updateOne(
      { userId: me.body.data.user._id, 'stocks.ticker': 'RELIANCE.NS' },
      { $set: { 'stocks.$.alertSentAt': new Date() } }
    );

    await agent.put('/api/v1/watchlist/RELIANCE.NS/alert').send({ alertAbove: 3200 });

    const doc = await Watchlist.findOne({ userId: me.body.data.user._id }).lean();
    expect(doc.stocks[0].alertSentAt).toBeNull();
    expect(doc.stocks[0].alertAbove).toBe(3200);
  });
});

describe('userId scoping', () => {
  it('never returns another user\'s watchlist stocks', async () => {
    const agentA = await registerAndLogin('h@example.com');
    const agentB = await registerAndLogin('i@example.com');
    await agentA.post('/api/v1/watchlist').send({ ticker: 'RELIANCE.NS', name: 'Reliance' });

    const res = await agentB.get('/api/v1/watchlist');
    expect(res.body.data.stocks).toEqual([]);
  });
});
