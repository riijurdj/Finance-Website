const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;

const SETUP_TOKEN = process.env.ADMIN_SETUP_TOKEN;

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

describe('POST /api/v1/admin/setup', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });
    expect(res.status).toBe(401);
  });

  it('returns 401 for an incorrect token', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/admin/setup').send({ token: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('promotes the calling (already-authenticated) user to admin', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });

    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('admin');
  });

  it('refuses to bootstrap a second admin while one already exists', async () => {
    const first = await registerAndLogin('c@example.com');
    await first.post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });

    const second = await registerAndLogin('d@example.com');
    const res = await second.post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });
    expect(res.status).toBe(403);
  });
});

describe('Admin-only routes reject a regular (non-admin) user', () => {
  it('GET /api/v1/admin/users returns 403 for a non-admin', async () => {
    const agent = await registerAndLogin('e@example.com');
    const res = await agent.get('/api/v1/admin/users');
    expect(res.status).toBe(403);
  });

  it('GET /api/v1/admin/feature-flags returns 403 for a non-admin', async () => {
    const agent = await registerAndLogin('f@example.com');
    const res = await agent.get('/api/v1/admin/feature-flags');
    expect(res.status).toBe(403);
  });

  it('returns 401 for every admin route with no auth at all', async () => {
    expect((await request(app).get('/api/v1/admin/users')).status).toBe(401);
    expect((await request(app).get('/api/v1/admin/feature-flags')).status).toBe(401);
    expect((await request(app).post('/api/v1/admin/users/000000000000000000000000/promote')).status).toBe(401);
  });
});

describe('Admin routes work correctly for an actual admin', () => {
  async function makeAdmin(email) {
    const agent = await registerAndLogin(email);
    await agent.post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });
    return agent;
  }

  it('lists all users', async () => {
    const admin = await makeAdmin('g@example.com');
    await registerAndLogin('h@example.com');

    const res = await admin.get('/api/v1/admin/users');
    expect(res.status).toBe(200);
    expect(res.body.data.users.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.users.every((u) => u.passwordHash === undefined)).toBe(true);
  });

  it('promotes and then demotes another user', async () => {
    const admin = await makeAdmin('i@example.com');
    const otherAgent = await registerAndLogin('j@example.com');
    const otherMe = await otherAgent.get('/api/v1/auth/me');
    const otherId = otherMe.body.data.user._id;

    const promoteRes = await admin.post(`/api/v1/admin/users/${otherId}/promote`);
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.user.role).toBe('admin');

    const demoteRes = await admin.post(`/api/v1/admin/users/${otherId}/demote`);
    expect(demoteRes.status).toBe(200);
    expect(demoteRes.body.data.user.role).toBe('user');
  });

  it('refuses to let an admin demote themselves', async () => {
    const admin = await makeAdmin('k@example.com');
    const me = await admin.get('/api/v1/auth/me');
    const selfId = me.body.data.user._id;

    const res = await admin.post(`/api/v1/admin/users/${selfId}/demote`);
    expect(res.status).toBe(400);
  });

  it('creates and toggles a feature flag', async () => {
    const admin = await makeAdmin('l@example.com');

    const createRes = await admin.put('/api/v1/admin/feature-flags/test_flag').send({ enabled: true, description: 'A test flag' });
    expect(createRes.status).toBe(200);
    expect(createRes.body.data.flag.enabled).toBe(true);

    const listRes = await admin.get('/api/v1/admin/feature-flags');
    expect(listRes.body.data.flags.some((f) => f.key === 'test_flag' && f.enabled === true)).toBe(true);

    const toggleRes = await admin.put('/api/v1/admin/feature-flags/test_flag').send({ enabled: false });
    expect(toggleRes.body.data.flag.enabled).toBe(false);
  });
});

describe('Feature flag kill switch — real end-to-end AI Actions gate', () => {
  async function makeAdmin(email) {
    const agent = await registerAndLogin(email);
    await agent.post('/api/v1/admin/setup').send({ token: SETUP_TOKEN });
    return agent;
  }

  it('disabling ai_actions_enabled blocks a real POST /ai/actions/propose call', async () => {
    const admin = await makeAdmin('m@example.com');
    await admin.put('/api/v1/admin/feature-flags/ai_actions_enabled').send({ enabled: false });

    const res = await admin
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Food & Dining', newLimit: 5000 } });
    expect(res.status).toBe(503);
  });
});
