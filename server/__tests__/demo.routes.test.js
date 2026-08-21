const request = require('supertest');
const { connectTestDB, disconnectTestDB } = require('./setup/db');

let app;

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
});

afterAll(async () => {
  await disconnectTestDB();
});

const READ_ROUTES = [
  '/api/v1/demo/dashboard',
  '/api/v1/demo/portfolio',
  '/api/v1/demo/portfolio/summary',
  '/api/v1/demo/portfolio/health',
  '/api/v1/demo/portfolio/benchmark',
  '/api/v1/demo/expenses/summary',
  '/api/v1/demo/goals',
  '/api/v1/demo/analytics/health-score',
  '/api/v1/demo/ai/financial-brief',
  '/api/v1/demo/signals/track-record',
];

describe('GET /api/v1/demo/* — no auth required, browsable without registering', () => {
  it.each(READ_ROUTES)('%s returns 200 with no auth cookie/token at all', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('/api/v1/demo/dashboard returns a realistic, internally-consistent shape', async () => {
    const res = await request(app).get('/api/v1/demo/dashboard');
    expect(res.body.data.netWorth).toBeGreaterThan(0);
    expect(res.body.data.assetsBreakdown).toHaveProperty('cash');
    expect(res.body.data.assetsBreakdown).toHaveProperty('investments');
    expect(res.body.data.cashFlowChart.length).toBeGreaterThan(0);
    // netWorth must actually equal the sum of its own parts, not a disconnected number.
    const { cash, investments, other } = res.body.data.assetsBreakdown;
    expect(res.body.data.netWorth).toBeCloseTo(cash + investments + other - res.body.data.liabilitiesTotal, 5);
  });

  it('/api/v1/demo/portfolio returns priced holdings including one mutual fund', async () => {
    const res = await request(app).get('/api/v1/demo/portfolio');
    const holdings = res.body.data.holdings;
    expect(holdings.length).toBeGreaterThan(0);
    expect(holdings.every((h) => typeof h.currentValue === 'number')).toBe(true);
    expect(holdings.some((h) => h.assetClass === 'mutual_fund')).toBe(true);
  });

  it('/api/v1/demo/goals returns goals with computed progress/status fields', async () => {
    const res = await request(app).get('/api/v1/demo/goals');
    expect(res.body.data.goals.length).toBeGreaterThan(0);
    expect(res.body.data.goals[0]).toHaveProperty('progressPct');
    expect(res.body.data.goals[0]).toHaveProperty('remaining');
  });
});

describe('Demo mode is structurally read-only — the critical isolation check', () => {
  // No POST/PUT/DELETE handler exists on demo.routes.js for any of these
  // paths, so a mutating request must fall through to the global 404
  // handler — proving there is no code path here that could ever write to
  // the database, not just that a check happens to block it.
  it.each(READ_ROUTES)('POST %s is rejected (no mutation route exists)', async (path) => {
    const res = await request(app).post(path).send({ malicious: true });
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it.each(READ_ROUTES)('DELETE %s is rejected (no mutation route exists)', async (path) => {
    const res = await request(app).delete(path);
    expect(res.status).toBe(404);
  });

  it('a demo response never includes anything resembling a real user id or email', async () => {
    const res = await request(app).get('/api/v1/demo/dashboard');
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/@/); // no email address anywhere in the payload
    expect(text).not.toContain('userId');
  });
});
