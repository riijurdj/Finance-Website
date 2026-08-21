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

describe('POST /api/v1/tags', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/tags').send({ name: 'takeout' });
    expect(res.status).toBe(401);
  });

  it('returns 400 for an empty name', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/tags').send({ name: '  ' });
    expect(res.status).toBe(400);
  });

  it('creates a tag for the authenticated user', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/tags').send({ name: 'takeout' });
    expect(res.status).toBe(201);
    expect(res.body.data.tag.name).toBe('takeout');
  });

  it('returns the existing tag instead of erroring on a case-insensitive duplicate', async () => {
    const agent = await registerAndLogin('c@example.com');
    await agent.post('/api/v1/tags').send({ name: 'takeout' });
    const res = await agent.post('/api/v1/tags').send({ name: 'Takeout' });

    expect(res.status).toBe(201);
    const list = await agent.get('/api/v1/tags');
    expect(list.body.data.tags).toHaveLength(1);
  });
});

describe('GET /api/v1/tags', () => {
  it('only returns the requesting user\'s tags (IDOR check)', async () => {
    const agentA = await registerAndLogin('d@example.com');
    const agentB = await registerAndLogin('e@example.com');
    await agentA.post('/api/v1/tags').send({ name: 'takeout' });

    const resB = await agentB.get('/api/v1/tags');
    expect(resB.body.data.tags).toHaveLength(0);

    const resA = await agentA.get('/api/v1/tags');
    expect(resA.body.data.tags).toHaveLength(1);
  });
});

describe('DELETE /api/v1/tags/:id', () => {
  it('returns 404 deleting another user\'s tag', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    const created = await agentA.post('/api/v1/tags').send({ name: 'takeout' });

    const res = await agentB.delete(`/api/v1/tags/${created.body.data.tag._id}`);
    expect(res.status).toBe(404);
  });

  it('deletes the owner\'s own tag', async () => {
    const agent = await registerAndLogin('h@example.com');
    const created = await agent.post('/api/v1/tags').send({ name: 'takeout' });

    const res = await agent.delete(`/api/v1/tags/${created.body.data.tag._id}`);
    expect(res.status).toBe(200);

    const list = await agent.get('/api/v1/tags');
    expect(list.body.data.tags).toHaveLength(0);
  });
});
