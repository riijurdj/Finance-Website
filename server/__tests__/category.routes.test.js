const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');
const { EXPENSE_CATEGORIES } = require('../config/constants');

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

describe('GET /api/v1/categories', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(401);
  });

  it('returns the built-in list and an empty custom list for a brand-new user', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/categories');

    expect(res.status).toBe(200);
    expect(res.body.data.builtIn).toEqual(EXPENSE_CATEGORIES);
    expect(res.body.data.custom).toEqual([]);
  });
});

describe('POST /api/v1/categories', () => {
  it('returns 400 for an empty name', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/categories').send({ name: '  ' });
    expect(res.status).toBe(400);
  });

  it('creates a custom category for the authenticated user', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.post('/api/v1/categories').send({ name: 'Pet Care' });

    expect(res.status).toBe(201);
    expect(res.body.data.category.name).toBe('Pet Care');

    const list = await agent.get('/api/v1/categories');
    expect(list.body.data.custom).toHaveLength(1);
  });

  it('rejects a name that duplicates a built-in category', async () => {
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.post('/api/v1/categories').send({ name: 'Groceries' });
    expect(res.status).toBe(400);
  });

  it('returns the existing custom category instead of erroring on a case-insensitive duplicate', async () => {
    const agent = await registerAndLogin('e@example.com');
    await agent.post('/api/v1/categories').send({ name: 'Pet Care' });
    const res = await agent.post('/api/v1/categories').send({ name: 'pet care' });

    expect(res.status).toBe(201);
    const list = await agent.get('/api/v1/categories');
    expect(list.body.data.custom).toHaveLength(1);
  });
});

describe('DELETE /api/v1/categories/:id', () => {
  it('returns 404 deleting another user\'s category', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    const created = await agentA.post('/api/v1/categories').send({ name: 'Pet Care' });

    const res = await agentB.delete(`/api/v1/categories/${created.body.data.category._id}`);
    expect(res.status).toBe(404);
  });

  it('deletes the owner\'s own custom category', async () => {
    const agent = await registerAndLogin('h@example.com');
    const created = await agent.post('/api/v1/categories').send({ name: 'Pet Care' });

    const res = await agent.delete(`/api/v1/categories/${created.body.data.category._id}`);
    expect(res.status).toBe(200);

    const list = await agent.get('/api/v1/categories');
    expect(list.body.data.custom).toHaveLength(0);
  });
});

describe('custom categories are usable end-to-end for transactions and rules', () => {
  it('accepts a transaction using a custom category and rejects an unknown one', async () => {
    const agent = await registerAndLogin('i@example.com');
    await agent.post('/api/v1/categories').send({ name: 'Pet Care' });

    const goodRes = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 500, category: 'Pet Care', date: new Date().toISOString(),
    });
    expect(goodRes.status).toBe(201);

    const badRes = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 500, category: 'Not A Category', date: new Date().toISOString(),
    });
    expect(badRes.status).toBe(400);
  });

  it('accepts a rule using a custom category', async () => {
    const agent = await registerAndLogin('j@example.com');
    await agent.post('/api/v1/categories').send({ name: 'Pet Care' });

    const res = await agent.post('/api/v1/rules').send({ whenText: 'Vet', thenCategory: 'Pet Care' });
    expect(res.status).toBe(201);
    expect(res.body.data.rule.thenCategory).toBe('Pet Care');
  });
});
