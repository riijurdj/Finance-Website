const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let ipoService;
let realFinnhubAdapter;

function futureDate(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

const FAKE_CALENDAR = [
  { symbol: 'AAA', name: 'Alpha Corp', exchange: 'NSE', date: futureDate(10), priceRange: '100-110', numberOfShares: 1000, status: 'expected' },
  { symbol: 'BBB', name: 'Beta Industries', exchange: 'BSE', date: futureDate(200), priceRange: '200-220', numberOfShares: 2000, status: 'expected' },
];

// finnhub.adapter faked the same way ai.routes.test.js fakes the AI
// adapters — this file never makes a live Finnhub call.
const fakeFinnhubAdapter = { getIpoCalendar: jest.fn().mockResolvedValue(FAKE_CALENDAR) };

async function enableIpoTracker() {
  const FeatureFlag = require('../models/FeatureFlag.model');
  await FeatureFlag.findOneAndUpdate(
    { key: 'ipo_tracker_enabled' },
    { $set: { enabled: true }, $setOnInsert: { key: 'ipo_tracker_enabled' } },
    { upsert: true }
  );
}

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  ipoService = require('../services/ipo.service');
  realFinnhubAdapter = ipoService.finnhubAdapter;
  ipoService.finnhubAdapter = fakeFinnhubAdapter;
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  ipoService.finnhubAdapter = realFinnhubAdapter;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('GET /api/v1/ipo/upcoming', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/ipo/upcoming?window=1m');
    expect(res.status).toBe(401);
  });

  it('returns 503 when the feature flag is off (fail-closed default)', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/ipo/upcoming?window=1m');
    expect(res.status).toBe(503);
  });

  it('returns 400 for an invalid window', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.get('/api/v1/ipo/upcoming?window=2y');
    expect(res.status).toBe(400);
  });

  it('returns IPOs within the requested window once enabled', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.get('/api/v1/ipo/upcoming?window=1m');
    expect(res.status).toBe(200);
    expect(res.body.data.ipos).toHaveLength(1);
    expect(res.body.data.ipos[0].name).toBe('Alpha Corp');
  });
});

describe('GET /api/v1/ipo/search', () => {
  it('returns matching IPOs by name substring', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.get('/api/v1/ipo/search?q=beta');
    expect(res.status).toBe(200);
    expect(res.body.data.ipos).toHaveLength(1);
    expect(res.body.data.ipos[0].name).toBe('Beta Industries');
  });

  it('returns 400 for a missing query', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('e@example.com');
    const res = await agent.get('/api/v1/ipo/search');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/ipo/watch + GET/DELETE', () => {
  it('adds an IPO to the tracked list, lists it, then removes it', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('f@example.com');

    const watchRes = await agent.post('/api/v1/ipo/watch').send({ name: 'Alpha Corp', symbol: 'AAA', source: 'manual' });
    expect(watchRes.status).toBe(201);
    const ipoId = watchRes.body.data.ipo._id;

    const listRes = await agent.get('/api/v1/ipo/watch');
    expect(listRes.body.data.ipos).toHaveLength(1);
    expect(listRes.body.data.ipos[0].source).toBe('manual');

    const deleteRes = await agent.delete(`/api/v1/ipo/watch/${ipoId}`);
    expect(deleteRes.status).toBe(200);

    const afterDelete = await agent.get('/api/v1/ipo/watch');
    expect(afterDelete.body.data.ipos).toHaveLength(0);
  });

  it('rejects tracking the same IPO twice', async () => {
    await enableIpoTracker();
    const agent = await registerAndLogin('g@example.com');
    await agent.post('/api/v1/ipo/watch').send({ name: 'Alpha Corp' });

    const res = await agent.post('/api/v1/ipo/watch').send({ name: 'Alpha Corp' });
    expect(res.status).toBe(400);
  });

  it('returns 401 for a missing/malformed id on delete, and 404 for another user\'s IPO', async () => {
    await enableIpoTracker();
    const agentA = await registerAndLogin('h@example.com');
    const agentB = await registerAndLogin('i@example.com');
    const watchRes = await agentA.post('/api/v1/ipo/watch').send({ name: 'Alpha Corp' });
    const ipoId = watchRes.body.data.ipo._id;

    const crossUserDelete = await agentB.delete(`/api/v1/ipo/watch/${ipoId}`);
    expect(crossUserDelete.status).toBe(404);

    const badId = await agentA.delete('/api/v1/ipo/watch/not-a-valid-id');
    expect(badId.status).toBe(400);
  });
});
