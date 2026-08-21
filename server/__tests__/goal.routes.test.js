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

const validGoal = { name: 'Emergency Fund', targetAmount: 300000, currentAmount: 184000, monthlyContribution: 12000 };

describe('POST /api/v1/goals', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/goals').send(validGoal);
    expect(res.status).toBe(401);
  });

  it('returns 400 for a non-positive target amount', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/goals').send({ ...validGoal, targetAmount: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a goal for the authenticated user, with computed metrics attached', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/goals').send(validGoal);

    expect(res.status).toBe(201);
    expect(res.body.data.goal.name).toBe('Emergency Fund');
    expect(res.body.data.goal.remaining).toBe(116000);
    expect(res.body.data.goal.progressPct).toBeCloseTo(61.333, 2);
  });
});

describe('GET /api/v1/goals', () => {
  it('only returns the requesting user\'s goals (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/goals').send(validGoal);

    const resB = await agentB.get('/api/v1/goals');
    expect(resB.body.data.goals).toHaveLength(0);

    const resA = await agentA.get('/api/v1/goals');
    expect(resA.body.data.goals).toHaveLength(1);
  });
});

describe('PUT /api/v1/goals/:id and DELETE /api/v1/goals/:id', () => {
  it('returns 404 when trying to modify another user\'s goal', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    const created = await agentA.post('/api/v1/goals').send(validGoal);
    const goalId = created.body.data.goal._id;

    const updateRes = await agentB.put(`/api/v1/goals/${goalId}`).send({ currentAmount: 999 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/goals/${goalId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own goal', async () => {
    const agent = await registerAndLogin('g@example.com');
    const created = await agent.post('/api/v1/goals').send(validGoal);
    const goalId = created.body.data.goal._id;

    const updateRes = await agent.put(`/api/v1/goals/${goalId}`).send({ currentAmount: 200000 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.goal.currentAmount).toBe(200000);

    const deleteRes = await agent.delete(`/api/v1/goals/${goalId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/goals');
    expect(listRes.body.data.goals).toHaveLength(0);
  });
});
