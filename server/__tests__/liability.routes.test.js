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

const validLiability = { name: 'HDFC Credit Card', type: 'credit_card', balance: 20000, minimumPayment: 2000 };

describe('POST /api/v1/liabilities', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/liabilities').send(validLiability);
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid type', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/liabilities').send({ ...validLiability, type: 'mortgage' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates a liability for the authenticated user', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/liabilities').send(validLiability);

    expect(res.status).toBe(201);
    expect(res.body.data.liability.name).toBe('HDFC Credit Card');
    expect(res.body.data.liability.balance).toBe(20000);
  });
});

describe('GET /api/v1/liabilities', () => {
  it('only returns the requesting user\'s liabilities (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/liabilities').send(validLiability);

    const resB = await agentB.get('/api/v1/liabilities');
    expect(resB.body.data.liabilities).toHaveLength(0);

    const resA = await agentA.get('/api/v1/liabilities');
    expect(resA.body.data.liabilities).toHaveLength(1);
  });
});

describe('PUT /api/v1/liabilities/:id and DELETE /api/v1/liabilities/:id', () => {
  it('returns 404 when trying to modify another user\'s liability', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    const created = await agentA.post('/api/v1/liabilities').send(validLiability);
    const liabilityId = created.body.data.liability._id;

    const updateRes = await agentB.put(`/api/v1/liabilities/${liabilityId}`).send({ balance: 99 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/liabilities/${liabilityId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own liability', async () => {
    const agent = await registerAndLogin('g@example.com');
    const created = await agent.post('/api/v1/liabilities').send(validLiability);
    const liabilityId = created.body.data.liability._id;

    const updateRes = await agent.put(`/api/v1/liabilities/${liabilityId}`).send({ balance: 15000 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.liability.balance).toBe(15000);

    const deleteRes = await agent.delete(`/api/v1/liabilities/${liabilityId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/liabilities');
    expect(listRes.body.data.liabilities).toHaveLength(0);
  });
});
