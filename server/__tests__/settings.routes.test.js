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

async function registerAndLogin(email, password = 'Str0ng!Pass') {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password, riskAppetite: 'moderate',
  });
  return agent;
}

describe('PUT /api/v1/settings/profile', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).put('/api/v1/settings/profile').send({ name: 'X' });
    expect(res.status).toBe(401);
  });

  it('updates name and riskAppetite', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.put('/api/v1/settings/profile').send({ name: 'Updated Name', riskAppetite: 'aggressive' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('Updated Name');
    expect(res.body.data.user.riskAppetite).toBe('aggressive');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('defaults aiProvider to gemini for a brand-new user', async () => {
    const agent = await registerAndLogin('ai-default@example.com');
    const res = await agent.put('/api/v1/settings/profile').send({ name: 'No-op' });
    expect(res.body.data.user.aiProvider).toBe('gemini');
  });

  it('updates aiProvider to groq', async () => {
    const agent = await registerAndLogin('ai-provider@example.com');
    const res = await agent.put('/api/v1/settings/profile').send({ aiProvider: 'groq' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.aiProvider).toBe('groq');
  });

  it('rejects an invalid aiProvider value', async () => {
    const agent = await registerAndLogin('ai-invalid@example.com');
    const res = await agent.put('/api/v1/settings/profile').send({ aiProvider: 'chatgpt' });
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/v1/settings/password', () => {
  it('returns 400 for an incorrect current password', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.put('/api/v1/settings/password').send({ currentPassword: 'WrongPass1!', newPassword: 'NewStr0ng!Pass' });
    expect(res.status).toBe(401); // AuthError, not ValidationError
  });

  it('changes the password and invalidates the current session', async () => {
    const agent = await registerAndLogin('c@example.com', 'OldStr0ng!Pass');
    const res = await agent.put('/api/v1/settings/password').send({ currentPassword: 'OldStr0ng!Pass', newPassword: 'NewStr0ng!Pass' });
    expect(res.status).toBe(200);

    // The old session's access token cookie was just cleared by the response,
    // but supertest's agent still holds it until overwritten — a stale
    // refresh attempt should now fail since the stored hash was invalidated.
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(401);

    // The new password logs in fine.
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'c@example.com', password: 'NewStr0ng!Pass' });
    expect(loginRes.status).toBe(200);
  });
});

describe('POST /api/v1/settings/logout-everywhere', () => {
  it('clears the session', async () => {
    const agent = await registerAndLogin('d@example.com');
    const res = await agent.post('/api/v1/settings/logout-everywhere');
    expect(res.status).toBe(200);

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(401);
  });
});

describe('GET /api/v1/settings/export', () => {
  it('returns the user\'s aggregated data with no other users\' data mixed in', async () => {
    const agentA = await registerAndLogin('e@example.com');
    const agentB = await registerAndLogin('f@example.com');
    await agentA.post('/api/v1/portfolio').send({
      ticker: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance', quantity: 10, avgBuyPrice: 2500,
    });
    await agentB.post('/api/v1/portfolio').send({
      ticker: 'TCS.NS', exchange: 'NSE', name: 'TCS', quantity: 5, avgBuyPrice: 3000,
    });

    const res = await agentA.get('/api/v1/settings/export');
    expect(res.status).toBe(200);
    expect(res.body.data.holdings).toHaveLength(1);
    expect(res.body.data.holdings[0].ticker).toBe('RELIANCE.NS');
    expect(res.body.data.profile.email).toBe('e@example.com');
    expect(res.body.data.profile.passwordHash).toBeUndefined();
  });
});

describe('DELETE /api/v1/settings/account', () => {
  it('requires the DELETE confirmation string', async () => {
    const agent = await registerAndLogin('g@example.com', 'Str0ng!Pass');
    const res = await agent.delete('/api/v1/settings/account').send({ password: 'Str0ng!Pass', confirmation: 'delete' });
    expect(res.status).toBe(400);
  });

  it('requires the correct password', async () => {
    const agent = await registerAndLogin('h@example.com', 'Str0ng!Pass');
    const res = await agent.delete('/api/v1/settings/account').send({ password: 'WrongPass1!', confirmation: 'DELETE' });
    expect(res.status).toBe(401);
  });

  it('deletes the account and all related data, and the user can no longer log in', async () => {
    const agent = await registerAndLogin('i@example.com', 'Str0ng!Pass');
    await agent.post('/api/v1/portfolio').send({
      ticker: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance', quantity: 10, avgBuyPrice: 2500,
    });
    await agent.post('/api/v1/watchlist').send({ ticker: 'TCS.NS', name: 'TCS' });

    const delRes = await agent.delete('/api/v1/settings/account').send({ password: 'Str0ng!Pass', confirmation: 'DELETE' });
    expect(delRes.status).toBe(200);

    const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'i@example.com', password: 'Str0ng!Pass' });
    expect(loginRes.status).toBe(401);
  });

  it('deletes every GridFS blob (not just the metadata rows) for a user with multiple uploaded documents', async () => {
    const mongoose = require('mongoose');
    const agent = await registerAndLogin('gridfs@example.com', 'Str0ng!Pass');

    // Sprint 2 — deleteAllForUser uses limit:0 (Mongo's own "no limit"
    // sentinel) to fetch every document before deleting each GridFS blob;
    // this seeds more than one to actually exercise that path rather than
    // the single-document case document.routes.test.js already covers.
    await agent.post('/api/v1/documents').attach('file', Buffer.from('doc one'), 'a.pdf');
    await agent.post('/api/v1/documents').attach('file', Buffer.from('doc two'), 'b.pdf');
    await agent.post('/api/v1/documents').attach('file', Buffer.from('doc three'), 'c.pdf');

    const beforeFilesCount = await mongoose.connection.db.collection('documents.files').countDocuments();
    expect(beforeFilesCount).toBeGreaterThanOrEqual(3);

    const delRes = await agent.delete('/api/v1/settings/account').send({ password: 'Str0ng!Pass', confirmation: 'DELETE' });
    expect(delRes.status).toBe(200);

    const afterFilesCount = await mongoose.connection.db.collection('documents.files').countDocuments();
    expect(afterFilesCount).toBe(0);
  });
});

describe('POST /api/v1/settings/wipe-data', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/settings/wipe-data').send({ confirmation: 'WIPE' });
    expect(res.status).toBe(401);
  });

  it('requires the WIPE confirmation string', async () => {
    const agent = await registerAndLogin('j@example.com', 'Str0ng!Pass');
    const res = await agent.post('/api/v1/settings/wipe-data').send({ password: 'Str0ng!Pass', confirmation: 'wipe' });
    expect(res.status).toBe(400);
  });

  it('requires the correct password', async () => {
    const agent = await registerAndLogin('k@example.com', 'Str0ng!Pass');
    const res = await agent.post('/api/v1/settings/wipe-data').send({ password: 'WrongPass1!', confirmation: 'WIPE' });
    expect(res.status).toBe(401);
  });

  it('deletes all financial data but the user can still log in afterward', async () => {
    const agent = await registerAndLogin('l@example.com', 'Str0ng!Pass');
    await agent.post('/api/v1/portfolio').send({
      ticker: 'RELIANCE.NS', exchange: 'NSE', name: 'Reliance', quantity: 10, avgBuyPrice: 2500,
    });
    await agent.post('/api/v1/watchlist').send({ ticker: 'TCS.NS', name: 'TCS' });

    const wipeRes = await agent.post('/api/v1/settings/wipe-data').send({ password: 'Str0ng!Pass', confirmation: 'WIPE' });
    expect(wipeRes.status).toBe(200);

    // Account still exists and the session is still valid — unlike deleteAccount.
    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);

    const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'l@example.com', password: 'Str0ng!Pass' });
    expect(loginRes.status).toBe(200);

    const holdingsRes = await agent.get('/api/v1/portfolio');
    expect(holdingsRes.body.data.holdings).toEqual([]);
    const watchlistRes = await agent.get('/api/v1/watchlist');
    expect(watchlistRes.body.data.stocks).toEqual([]);
  });
});
