const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

// supertest doesn't parse arbitrary binary responses into a Buffer by
// default — this accumulates the raw bytes so the download test can assert
// on an exact byte-for-byte match against the original upload.
function binaryParser(res, callback) {
  res.setEncoding('binary');
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => callback(null, Buffer.from(data, 'binary')));
}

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

describe('POST /api/v1/documents', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/documents').attach('file', Buffer.from('hello'), 'note.txt');
    expect(res.status).toBe(401);
  });

  it('returns 400 with no file attached', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/documents');
    expect(res.status).toBe(400);
  });

  it('uploads a file, storing it in GridFS and creating a metadata row', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/documents').attach('file', Buffer.from('fake pdf bytes'), 'receipt.pdf');

    expect(res.status).toBe(201);
    expect(res.body.data.document.filename).toBe('receipt.pdf');
    expect(res.body.data.document.status).toBe('stored');
    expect(res.body.data.document.source).toBe('upload');
    // The GridFS storage reference is an internal detail, never surfaced to the client.
    expect(res.body.data.document.gridFsFileId).toBeUndefined();
  });
});

describe('GET /api/v1/documents', () => {
  it('only returns the requesting user\'s documents (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/documents').attach('file', Buffer.from('x'), 'a.pdf');

    const resB = await agentB.get('/api/v1/documents');
    expect(resB.body.data.documents).toHaveLength(0);

    const resA = await agentA.get('/api/v1/documents');
    expect(resA.body.data.documents).toHaveLength(1);
  });
});

describe('GET /api/v1/documents/:id/download', () => {
  it('streams back the exact original bytes', async () => {
    const agent = await registerAndLogin('e@example.com');
    const original = Buffer.from('the quick brown fox');
    const uploadRes = await agent.post('/api/v1/documents').attach('file', original, 'note.txt');
    const id = uploadRes.body.data.document._id;

    const downloadRes = await agent.get(`/api/v1/documents/${id}/download`).buffer().parse(binaryParser);
    expect(downloadRes.status).toBe(200);
    expect(Buffer.compare(downloadRes.body, original)).toBe(0);
  });

  it('returns 404 downloading another user\'s document', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    const uploadRes = await agentA.post('/api/v1/documents').attach('file', Buffer.from('x'), 'a.pdf');
    const id = uploadRes.body.data.document._id;

    const res = await agentB.get(`/api/v1/documents/${id}/download`);
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/v1/documents/:id', () => {
  it('returns 404 deleting another user\'s document', async () => {
    const agentA = await registerAndLogin('h@example.com');
    const agentB = await registerAndLogin('i@example.com');
    const uploadRes = await agentA.post('/api/v1/documents').attach('file', Buffer.from('x'), 'a.pdf');
    const id = uploadRes.body.data.document._id;

    const res = await agentB.delete(`/api/v1/documents/${id}`);
    expect(res.status).toBe(404);
  });

  it('deletes the owner\'s own document, including its GridFS blob', async () => {
    const agent = await registerAndLogin('j@example.com');
    const uploadRes = await agent.post('/api/v1/documents').attach('file', Buffer.from('x'), 'a.pdf');
    const id = uploadRes.body.data.document._id;

    const deleteRes = await agent.delete(`/api/v1/documents/${id}`);
    expect(deleteRes.status).toBe(200);

    const listRes = await agent.get('/api/v1/documents');
    expect(listRes.body.data.documents).toHaveLength(0);

    // The blob itself is gone too, not just the metadata row.
    const downloadRes = await agent.get(`/api/v1/documents/${id}/download`);
    expect(downloadRes.status).toBe(404);
  });
});
