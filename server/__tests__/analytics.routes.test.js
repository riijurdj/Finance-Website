const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let NetWorthSnapshot;

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  NetWorthSnapshot = require('../models/NetWorthSnapshot.model');
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('GET /api/v1/analytics/health-score', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/analytics/health-score');
    expect(res.status).toBe(401);
  });

  it('returns a valid 0-100 score with a first-time explanation for a brand-new user', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/analytics/health-score');

    expect(res.status).toBe(200);
    expect(res.body.data.overall).toBeGreaterThanOrEqual(0);
    expect(res.body.data.overall).toBeLessThanOrEqual(100);
    expect(res.body.data.explanation).toMatch(/first Health Score/);
  });

  it('names the sub-score that improved once a prior day\'s snapshot exists', async () => {
    const agent = await registerAndLogin('b@example.com');
    const me = await agent.get('/api/v1/auth/me');
    const userId = me.body.data.user._id;

    // Seed yesterday's snapshot directly — the only way to get a genuine
    // "prior day" without waiting a real day or mocking the clock.
    await NetWorthSnapshot.create({
      userId, date: '2020-01-01', netWorth: 0, cash: 0, investments: 0, other: 0, liabilitiesTotal: 0,
      healthScore: 10, subScores: { savings: 0, emergencyFund: 0, debt: 100, investing: 0, diversification: null, spendingControl: 100 },
    });

    await agent.post('/api/v1/accounts').send({ name: 'Savings', type: 'bank', balance: 500000 });
    const res = await agent.get('/api/v1/analytics/health-score');

    expect(res.status).toBe(200);
    expect(res.body.data.explanation).not.toMatch(/first Health Score/);
    expect(res.body.data.explanation).toMatch(/since 2020-01-01/);
  });
});

describe('GET /api/v1/analytics/spending-breakdown', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/analytics/spending-breakdown');
    expect(res.status).toBe(401);
  });

  it('reflects this month\'s transactions against last month (zero for a brand-new user)', async () => {
    const agent = await registerAndLogin('c@example.com');
    const now = new Date().toISOString();
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 4500, category: 'Food & Dining', date: now });

    const res = await agent.get('/api/v1/analytics/spending-breakdown');
    expect(res.status).toBe(200);
    const food = res.body.data.categories.find((c) => c.category === 'Food & Dining');
    expect(food).toMatchObject({ current: 4500, previous: 0, delta: 4500 });
  });

  it('only reflects the requesting user\'s own transactions (scoping check)', async () => {
    const agentA = await registerAndLogin('d@example.com');
    const agentB = await registerAndLogin('e@example.com');
    const now = new Date().toISOString();
    await agentA.post('/api/v1/expenses').send({ type: 'expense', amount: 9999, category: 'Shopping', date: now });

    const resB = await agentB.get('/api/v1/analytics/spending-breakdown');
    expect(resB.body.data.categories).toHaveLength(0);
  });
});

describe('GET /api/v1/analytics/net-worth-change', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/analytics/net-worth-change');
    expect(res.status).toBe(401);
  });

  it('reports "not enough history" on the very first call', async () => {
    const agent = await registerAndLogin('f@example.com');
    const res = await agent.get('/api/v1/analytics/net-worth-change');

    expect(res.status).toBe(200);
    expect(res.body.data.previousNetWorth).toBeNull();
    expect(res.body.data.message).toMatch(/Not enough history/);
  });

  it('computes a real change once a prior day\'s snapshot exists', async () => {
    const agent = await registerAndLogin('g@example.com');
    const me = await agent.get('/api/v1/auth/me');
    const userId = me.body.data.user._id;

    await NetWorthSnapshot.create({
      userId, date: '2020-01-01', netWorth: 100000, cash: 100000, investments: 0, other: 0, liabilitiesTotal: 0,
    });
    await agent.post('/api/v1/accounts').send({ name: 'Savings', type: 'bank', balance: 150000 });

    const res = await agent.get('/api/v1/analytics/net-worth-change');
    expect(res.body.data.change).toBe(50000);
    expect(res.body.data.breakdown.cash).toBe(50000);
  });
});
