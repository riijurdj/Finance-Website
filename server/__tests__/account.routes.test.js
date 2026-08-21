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

const validAccount = { name: 'HDFC Savings', type: 'bank', balance: 50000, institution: 'HDFC Bank' };

describe('POST /api/v1/accounts', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/accounts').send(validAccount);
    expect(res.status).toBe(401);
  });

  it('returns 400 for an invalid type', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/accounts').send({ ...validAccount, type: 'crypto' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates an account for the authenticated user', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/accounts').send(validAccount);

    expect(res.status).toBe(201);
    expect(res.body.data.account.name).toBe('HDFC Savings');
    expect(res.body.data.account.balance).toBe(50000);
  });
});

describe('GET /api/v1/accounts', () => {
  it('only returns the requesting user\'s accounts (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/accounts').send(validAccount);

    const resB = await agentB.get('/api/v1/accounts');
    expect(resB.body.data.accounts).toHaveLength(0);

    const resA = await agentA.get('/api/v1/accounts');
    expect(resA.body.data.accounts).toHaveLength(1);
  });
});

describe('PUT /api/v1/accounts/:id and DELETE /api/v1/accounts/:id', () => {
  it('returns 404 when trying to modify another user\'s account', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    const created = await agentA.post('/api/v1/accounts').send(validAccount);
    const accountId = created.body.data.account._id;

    const updateRes = await agentB.put(`/api/v1/accounts/${accountId}`).send({ balance: 99 });
    expect(updateRes.status).toBe(404);

    const deleteRes = await agentB.delete(`/api/v1/accounts/${accountId}`);
    expect(deleteRes.status).toBe(404);
  });

  it('updates and then deletes the owner\'s own account', async () => {
    const agent = await registerAndLogin('g@example.com');
    const created = await agent.post('/api/v1/accounts').send(validAccount);
    const accountId = created.body.data.account._id;

    const updateRes = await agent.put(`/api/v1/accounts/${accountId}`).send({ balance: 75000 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.account.balance).toBe(75000);

    const deleteRes = await agent.delete(`/api/v1/accounts/${accountId}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/accounts');
    expect(listRes.body.data.accounts).toHaveLength(0);
  });
});
