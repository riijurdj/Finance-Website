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

const validRule = { whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: 'takeout' };

describe('POST /api/v1/rules', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/rules').send(validRule);
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid category', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/rules').send({ ...validRule, thenCategory: 'Not A Real Category' });
    expect(res.status).toBe(400);
  });

  it('creates a rule for the authenticated user, enabled by default', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/rules').send(validRule);

    expect(res.status).toBe(201);
    expect(res.body.data.rule.whenText).toBe('Swiggy');
    expect(res.body.data.rule.enabled).toBe(true);
  });
});

describe('GET /api/v1/rules', () => {
  it('only returns the requesting user\'s rules (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/rules').send(validRule);

    const resB = await agentB.get('/api/v1/rules');
    expect(resB.body.data.rules).toHaveLength(0);

    const resA = await agentA.get('/api/v1/rules');
    expect(resA.body.data.rules).toHaveLength(1);
  });
});

describe('PUT/DELETE /api/v1/rules/:id', () => {
  it('returns 404 modifying another user\'s rule', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    const created = await agentA.post('/api/v1/rules').send(validRule);
    const id = created.body.data.rule._id;

    const updateRes = await agentB.put(`/api/v1/rules/${id}`).send({ enabled: false });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/rules/${id}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own rule', async () => {
    const agent = await registerAndLogin('g@example.com');
    const created = await agent.post('/api/v1/rules').send(validRule);
    const id = created.body.data.rule._id;

    const updateRes = await agent.put(`/api/v1/rules/${id}`).send({ enabled: false });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.rule.enabled).toBe(false);

    const deleteRes = await agent.delete(`/api/v1/rules/${id}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/rules');
    expect(listRes.body.data.rules).toHaveLength(0);
  });
});

describe('Rule application on new transactions', () => {
  // thenCategory is deliberately NOT 'Food & Dining' here — the keyword
  // fallback categorizer would already map "Swiggy" to Food & Dining on its
  // own, which would make these assertions pass even if rule application
  // were silently broken. 'Entertainment' only shows up if the rule
  // genuinely fired, and its absence only proves the rule genuinely didn't.
  const entertainmentRule = { whenText: 'Swiggy', thenCategory: 'Entertainment', thenTag: 'takeout' };

  it('applies an enabled rule\'s category and tag to a matching new transaction', async () => {
    const agent = await registerAndLogin('h@example.com');
    await agent.post('/api/v1/rules').send(entertainmentRule);

    const res = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, description: 'Swiggy order #123', date: '2026-08-01',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.transaction.category).toBe('Entertainment');
    expect(res.body.data.transaction.tags).toEqual(['takeout']);
    expect(res.body.data.transaction.aiCategorized).toBe(false);
  });

  it('a disabled rule is never applied, falling back to normal auto-categorization', async () => {
    const agent = await registerAndLogin('i@example.com');
    await agent.post('/api/v1/rules').send({ ...entertainmentRule, enabled: false });

    const res = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, description: 'Swiggy order', date: '2026-08-01',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.transaction.category).toBe('Food & Dining');
    expect(res.body.data.transaction.aiCategorized).toBe(true);
  });
});
