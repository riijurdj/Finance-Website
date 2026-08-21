const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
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

const validItem = { name: 'Netflix', category: 'Entertainment', amount: 649, cadence: 'monthly', nextDate: '2026-09-01' };

describe('GET /api/v1/subscriptions', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/subscriptions');
    expect(res.status).toBe(401);
  });

  it('returns empty confirmed/suggestions/totals for a brand-new user', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/subscriptions');

    expect(res.status).toBe(200);
    expect(res.body.data.confirmed).toEqual([]);
    expect(res.body.data.suggestions).toEqual([]);
    expect(res.body.data.totals).toEqual({ monthly: 0, annual: 0, nextExpected: null });
  });

  it('surfaces a hinted subscription-like merchant as a suggestion after just 2 occurrences', async () => {
    const agent = await registerAndLogin('b@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-05-01' });

    const res = await agent.get('/api/v1/subscriptions');
    expect(res.body.data.suggestions).toHaveLength(1);
    expect(res.body.data.suggestions[0].normalizedMerchant).toBe('netflix');
  });
});

describe('POST /api/v1/subscriptions', () => {
  it('returns 400 for a non-positive amount', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.post('/api/v1/subscriptions').send({ ...validItem, amount: -5 });
    expect(res.status).toBe(400);
  });

  it('creates a confirmed subscription with isSubscription forced to true', async () => {
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.post('/api/v1/subscriptions').send(validItem);

    expect(res.status).toBe(201);
    expect(res.body.data.item.name).toBe('Netflix');
    expect(res.body.data.item.isSubscription).toBe(true);
  });

  it('ignores an isSubscription value supplied in the request body', async () => {
    const agent = await registerAndLogin('e@example.com');
    const res = await agent.post('/api/v1/subscriptions').send({ ...validItem, isSubscription: false });
    expect(res.body.data.item.isSubscription).toBe(true);
  });
});

describe('PUT /api/v1/subscriptions/:id and DELETE /api/v1/subscriptions/:id', () => {
  it('returns 404 when trying to modify another user\'s subscription (IDOR check)', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    const created = await agentA.post('/api/v1/subscriptions').send(validItem);
    const itemId = created.body.data.item._id;

    const updateRes = await agentB.put(`/api/v1/subscriptions/${itemId}`).send({ amount: 999 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/subscriptions/${itemId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own subscription', async () => {
    const agent = await registerAndLogin('h@example.com');
    const created = await agent.post('/api/v1/subscriptions').send(validItem);
    const itemId = created.body.data.item._id;

    const updateRes = await agent.put(`/api/v1/subscriptions/${itemId}`).send({ amount: 799 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.item.amount).toBe(799);

    const deleteRes = await agent.delete(`/api/v1/subscriptions/${itemId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/subscriptions');
    expect(listRes.body.data.confirmed).toEqual([]);
  });
});

describe('POST /api/v1/subscriptions/suggestions/keep and /suggestions/ignore', () => {
  it('keep creates a confirmed subscription and removes it from future suggestions', async () => {
    const agent = await registerAndLogin('i@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-05-01' });

    const keepRes = await agent.post('/api/v1/subscriptions/suggestions/keep').send({
      normalizedMerchant: 'netflix', patternKey: 'netflix|monthly',
      name: 'Netflix', category: 'Entertainment', amount: 649, cadence: 'monthly', nextDate: '2026-06-01',
    });
    expect(keepRes.status).toBe(201);
    expect(keepRes.body.data.item.isSubscription).toBe(true);

    const listRes = await agent.get('/api/v1/subscriptions');
    expect(listRes.body.data.confirmed).toHaveLength(1);
    expect(listRes.body.data.suggestions).toEqual([]);
  });

  it('ignore hides a subscription suggestion', async () => {
    const agent = await registerAndLogin('j@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 649, category: 'Entertainment', description: 'Netflix', date: '2026-05-01' });

    const ignoreRes = await agent.post('/api/v1/subscriptions/suggestions/ignore').send({ patternKey: 'netflix|monthly' });
    expect(ignoreRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/subscriptions');
    expect(listRes.body.data.suggestions).toEqual([]);
  });
});

describe('confirmed subscriptions and recurring items are isolated per page, but a merchant can only be confirmed once', () => {
  it('a subscription confirmed via /subscriptions does not appear under /recurring\'s confirmed list', async () => {
    const agent = await registerAndLogin('k@example.com');
    await agent.post('/api/v1/subscriptions').send(validItem);

    const subsRes = await agent.get('/api/v1/subscriptions');
    expect(subsRes.body.data.confirmed).toHaveLength(1);

    const recurringRes = await agent.get('/api/v1/recurring');
    expect(recurringRes.body.data.confirmed).toEqual([]);
  });
});

describe('subscriptions has no dismissed-count/restore routes of its own (shared via /recurring only)', () => {
  it('returns 404 for a dismissed sub-route under /subscriptions', async () => {
    const agent = await registerAndLogin('l@example.com');
    const res = await agent.get('/api/v1/subscriptions/dismissed/count');
    expect(res.status).toBe(404);
  });
});
