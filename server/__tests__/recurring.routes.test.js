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

const validItem = { name: 'Rent', category: 'Housing', amount: 20000, cadence: 'monthly', nextDate: '2026-09-01' };

describe('GET /api/v1/recurring', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/recurring');
    expect(res.status).toBe(401);
  });

  it('returns empty confirmed/suggestions/totals for a brand-new user', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/recurring');

    expect(res.status).toBe(200);
    expect(res.body.data.confirmed).toEqual([]);
    expect(res.body.data.suggestions).toEqual([]);
    expect(res.body.data.totals).toEqual({ monthly: 0, annual: 0, nextExpected: null });
  });

  it('surfaces a detected pattern from real transaction history as a suggestion', async () => {
    const agent = await registerAndLogin('b@example.com');
    // No hint words -> needs 3+ stable monthly occurrences to qualify.
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-03-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-05-01' });

    const res = await agent.get('/api/v1/recurring');
    expect(res.body.data.suggestions).toHaveLength(1);
    expect(res.body.data.suggestions[0].normalizedMerchant).toBe('local grocery store');
    expect(res.body.data.suggestions[0].patternKey).toBe('local grocery store|monthly');
  });
});

describe('POST /api/v1/recurring', () => {
  it('returns 400 for a non-positive amount', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.post('/api/v1/recurring').send({ ...validItem, amount: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 for an invalid cadence', async () => {
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.post('/api/v1/recurring').send({ ...validItem, cadence: 'daily' });
    expect(res.status).toBe(400);
  });

  it('creates a confirmed recurring item with isSubscription forced to false', async () => {
    const agent = await registerAndLogin('e@example.com');
    const res = await agent.post('/api/v1/recurring').send(validItem);

    expect(res.status).toBe(201);
    expect(res.body.data.item.name).toBe('Rent');
    expect(res.body.data.item.isSubscription).toBe(false);
    expect(res.body.data.item.source).toBe('manual');
  });

  it('ignores an isSubscription value supplied in the request body (server controls it, not the client)', async () => {
    const agent = await registerAndLogin('f@example.com');
    const res = await agent.post('/api/v1/recurring').send({ ...validItem, isSubscription: true });
    expect(res.body.data.item.isSubscription).toBe(false);
  });
});

describe('PUT /api/v1/recurring/:id and DELETE /api/v1/recurring/:id', () => {
  it('returns 404 when trying to modify another user\'s item (IDOR check)', async () => {
    const agentA = await registerAndLogin('g@example.com');
    const agentB = await registerAndLogin('h@example.com');
    const created = await agentA.post('/api/v1/recurring').send(validItem);
    const itemId = created.body.data.item._id;

    const updateRes = await agentB.put(`/api/v1/recurring/${itemId}`).send({ amount: 999 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/recurring/${itemId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('returns 400 for a malformed id', async () => {
    const agent = await registerAndLogin('i@example.com');
    const res = await agent.put('/api/v1/recurring/not-a-valid-id').send({ amount: 999 });
    expect(res.status).toBe(400);
  });

  it('updates and then deletes the owner\'s own item', async () => {
    const agent = await registerAndLogin('j@example.com');
    const created = await agent.post('/api/v1/recurring').send(validItem);
    const itemId = created.body.data.item._id;

    const updateRes = await agent.put(`/api/v1/recurring/${itemId}`).send({ amount: 21000, active: false });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.item.amount).toBe(21000);
    expect(updateRes.body.data.item.active).toBe(false);

    const deleteRes = await agent.delete(`/api/v1/recurring/${itemId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/recurring');
    expect(listRes.body.data.confirmed).toEqual([]);
  });
});

describe('POST /api/v1/recurring/suggestions/keep and /suggestions/ignore', () => {
  const suggestionPayload = {
    normalizedMerchant: 'local grocery store', patternKey: 'local grocery store|monthly',
    name: 'Local Grocery Store', category: 'Groceries', amount: 3000, cadence: 'monthly', nextDate: '2026-06-01',
  };

  it('keep creates a confirmed item and removes it from future suggestions', async () => {
    const agent = await registerAndLogin('k@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-03-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-05-01' });

    const keepRes = await agent.post('/api/v1/recurring/suggestions/keep').send(suggestionPayload);
    expect(keepRes.status).toBe(201);
    expect(keepRes.body.data.item.source).toBe('detected');
    expect(keepRes.body.data.item.normalizedMerchant).toBe('local grocery store');

    const listRes = await agent.get('/api/v1/recurring');
    expect(listRes.body.data.confirmed).toHaveLength(1);
    expect(listRes.body.data.suggestions).toEqual([]); // now excluded via confirmedMerchants filter
  });

  it('keep returns 400 without a patternKey', async () => {
    const agent = await registerAndLogin('l@example.com');
    const { patternKey, ...withoutKey } = suggestionPayload;
    const res = await agent.post('/api/v1/recurring/suggestions/keep').send(withoutKey);
    expect(res.status).toBe(400);
  });

  it('ignore hides a suggestion and persists across requests', async () => {
    const agent = await registerAndLogin('m@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-03-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-04-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 3000, category: 'Groceries', description: 'Local Grocery Store', date: '2026-05-01' });

    const ignoreRes = await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'local grocery store|monthly' });
    expect(ignoreRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/recurring');
    expect(listRes.body.data.suggestions).toEqual([]);
  });

  it('ignore is idempotent — a second identical ignore call does not error', async () => {
    const agent = await registerAndLogin('n@example.com');
    await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'ghost|monthly' });
    const res = await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'ghost|monthly' });
    expect(res.status).toBe(200);
  });
});

describe('GET /api/v1/recurring/dismissed/count and POST /api/v1/recurring/dismissed/restore', () => {
  it('count reflects the number of ignored patterns, and restore clears them', async () => {
    const agent = await registerAndLogin('o@example.com');
    await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'a|monthly' });
    await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'b|monthly' });

    const countRes = await agent.get('/api/v1/recurring/dismissed/count');
    expect(countRes.body.data.count).toBe(2);

    const restoreRes = await agent.post('/api/v1/recurring/dismissed/restore');
    expect(restoreRes.status).toBe(200);

    const countAfter = await agent.get('/api/v1/recurring/dismissed/count');
    expect(countAfter.body.data.count).toBe(0);
  });

  it('dismissed/count and restore require auth', async () => {
    const countRes = await request(app).get('/api/v1/recurring/dismissed/count');
    expect(countRes.status).toBe(401);
    const restoreRes = await request(app).post('/api/v1/recurring/dismissed/restore');
    expect(restoreRes.status).toBe(401);
  });
});

describe('dismissed patterns are shared across Recurring and Subscriptions', () => {
  it('ignoring a pattern via /recurring also hides it from /subscriptions\' dismissed count', async () => {
    const agent = await registerAndLogin('p@example.com');
    await agent.post('/api/v1/recurring/suggestions/ignore').send({ patternKey: 'shared|monthly' });

    const recurringCount = await agent.get('/api/v1/recurring/dismissed/count');
    expect(recurringCount.body.data.count).toBe(1);

    // Ignoring the same pattern again via the Subscriptions route is idempotent, not a duplicate.
    const subsIgnore = await agent.post('/api/v1/subscriptions/suggestions/ignore').send({ patternKey: 'shared|monthly' });
    expect(subsIgnore.status).toBe(200);

    const recurringCountAfter = await agent.get('/api/v1/recurring/dismissed/count');
    expect(recurringCountAfter.body.data.count).toBe(1);
  });
});
