const request = require('supertest');
const { connectTestDB, disconnectTestDB, clearTestDB } = require('./setup/db');

let app;
let inboxService;
let realGmailAdapter;

function fakeGmailAdapter() {
  return {
    exchangeAuthCode: jest.fn().mockResolvedValue({
      access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
      expiry_date: Date.now() + 3600000, scope: 'gmail.readonly',
    }),
    getValidAccessToken: jest.fn().mockResolvedValue({
      accessToken: 'fake-access-token', expiresAt: new Date(Date.now() + 3600000), refreshed: false,
    }),
    revokeAccessToken: jest.fn().mockResolvedValue(true),
    fetchRecentBankEmails: jest.fn().mockResolvedValue([
      { id: 'msg1', subject: 'Debit Alert', snippet: 'Rs.487 debited to SWIGGY', from: 'alerts@hdfcbank.net', date: new Date() },
    ]),
    parseTransactionEmail: jest.fn().mockReturnValue({
      extractedAmount: 487, extractedType: 'expense', extractedMerchant: 'SWIGGY', extractedDate: new Date(), confidence: 'high',
    }),
  };
}

function fakePdfAdapter(rows) {
  return {
    extractText: jest.fn().mockResolvedValue('hdfc statement text'),
    detectBankFormat: jest.fn().mockReturnValue('hdfc_savings'),
    parseStatementText: jest.fn().mockReturnValue(rows),
  };
}

const DEFAULT_PDF_ROW = {
  extractedAmount: 5000, extractedType: 'expense', extractedMerchant: 'HDFC ATM MG ROAD',
  extractedDate: new Date(), confidence: 'high', rawLine: '05/08/26 ...', rowKey: 'pdf-row-1',
};

// Route tests hit the real Express app + real DB, but must not make live
// Gmail API / pdf-parse calls — swap the singleton's adapter dependencies
// for deterministic fakes for the duration of this file, restore them after
// (same pattern as portfolio.routes.test.js's fake stockService).
let realPdfAdapter;

beforeAll(async () => {
  await connectTestDB();
  app = require('../app');
  inboxService = require('../services/inbox.service');
  realGmailAdapter = inboxService.gmailAdapter;
  realPdfAdapter = inboxService.pdfAdapter;
});

beforeEach(() => {
  inboxService.gmailAdapter = fakeGmailAdapter();
  inboxService.pdfAdapter = fakePdfAdapter([DEFAULT_PDF_ROW]);
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  inboxService.gmailAdapter = realGmailAdapter;
  inboxService.pdfAdapter = realPdfAdapter;
  await disconnectTestDB();
});

async function registerAndLogin(email) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send({
    name: 'Test User', email, password: 'Str0ng!Pass', riskAppetite: 'moderate',
  });
  return agent;
}

describe('Gmail connection flow', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/inbox/gmail/connect').send({ code: 'abc' });
    expect(res.status).toBe(401);
  });

  it('returns 400 without a code', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/inbox/gmail/connect').send({});
    expect(res.status).toBe(400);
  });

  it('connects, reports status, then disconnects', async () => {
    const agent = await registerAndLogin('b@example.com');

    const statusBefore = await agent.get('/api/v1/inbox/gmail/status');
    expect(statusBefore.body.data.connected).toBe(false);

    const connectRes = await agent.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });
    expect(connectRes.status).toBe(200);

    const statusAfter = await agent.get('/api/v1/inbox/gmail/status');
    expect(statusAfter.body.data.connected).toBe(true);

    const disconnectRes = await agent.delete('/api/v1/inbox/gmail/connect');
    expect(disconnectRes.status).toBe(200);

    const statusFinal = await agent.get('/api/v1/inbox/gmail/status');
    expect(statusFinal.body.data.connected).toBe(false);
  });
});

describe('POST /api/v1/inbox/sync-gmail and review queue', () => {
  it('returns 400 when Gmail is not connected yet', async () => {
    const agent = await registerAndLogin('c@example.com');
    const res = await agent.post('/api/v1/inbox/sync-gmail');
    expect(res.status).toBe(400);
  });

  it('syncs, lists, confirms, and rejects candidates end to end', async () => {
    const agent = await registerAndLogin('d@example.com');
    await agent.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });

    const syncRes = await agent.post('/api/v1/inbox/sync-gmail');
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.created).toBe(1);

    const listRes = await agent.get('/api/v1/inbox');
    expect(listRes.body.data.candidates).toHaveLength(1);
    const candidateId = listRes.body.data.candidates[0]._id;

    const confirmRes = await agent.post(`/api/v1/inbox/${candidateId}/confirm`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.transaction.source).toBe('gmail_auto');
    expect(confirmRes.body.data.transaction.amount).toBe(487);

    const listAfterConfirm = await agent.get('/api/v1/inbox');
    expect(listAfterConfirm.body.data.candidates).toHaveLength(0);
  });

  it('rejects a candidate without creating a transaction', async () => {
    const agent = await registerAndLogin('e@example.com');
    await agent.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });
    await agent.post('/api/v1/inbox/sync-gmail');
    const candidateId = (await agent.get('/api/v1/inbox')).body.data.candidates[0]._id;

    const rejectRes = await agent.post(`/api/v1/inbox/${candidateId}/reject`);
    expect(rejectRes.status).toBe(200);

    const listAfter = await agent.get('/api/v1/inbox');
    expect(listAfter.body.data.candidates).toHaveLength(0);
  });

  it('only returns the requesting user\'s candidates (IDOR check)', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    await agentA.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });
    await agentA.post('/api/v1/inbox/sync-gmail');

    const resB = await agentB.get('/api/v1/inbox');
    expect(resB.body.data.candidates).toHaveLength(0);
  });

  it('returns 404 when confirming another user\'s candidate', async () => {
    const agentA = await registerAndLogin('h@example.com');
    const agentB = await registerAndLogin('i@example.com');
    await agentA.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });
    await agentA.post('/api/v1/inbox/sync-gmail');
    const candidateId = (await agentA.get('/api/v1/inbox')).body.data.candidates[0]._id;

    const res = await agentB.post(`/api/v1/inbox/${candidateId}/confirm`);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/v1/inbox/upload-statement', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/api/v1/inbox/upload-statement')
      .attach('file', Buffer.from('%PDF fake'), { filename: 'statement.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(401);
  });

  it('returns 400 when no file is attached', async () => {
    const agent = await registerAndLogin('j@example.com');
    const res = await agent.post('/api/v1/inbox/upload-statement');
    expect(res.status).toBe(400);
  });

  it('returns 400 for a non-PDF file (mimetype rejected before parsing)', async () => {
    const agent = await registerAndLogin('k@example.com');
    const res = await agent
      .post('/api/v1/inbox/upload-statement')
      .attach('file', Buffer.from('not a pdf'), { filename: 'notes.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for a file over the 10MB size limit', async () => {
    const agent = await registerAndLogin('l@example.com');
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
    const res = await agent
      .post('/api/v1/inbox/upload-statement')
      .attach('file', oversized, { filename: 'big.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
  }, 15000);

  it('returns 400 for an unrecognized bank statement format', async () => {
    const agent = await registerAndLogin('m@example.com');
    inboxService.pdfAdapter = fakePdfAdapter([]);
    inboxService.pdfAdapter.detectBankFormat.mockReturnValue(null);

    const res = await agent
      .post('/api/v1/inbox/upload-statement')
      .attach('file', Buffer.from('%PDF fake'), { filename: 'statement.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
  });

  it('parses a statement into candidates reviewable in the same queue as Gmail candidates', async () => {
    const agent = await registerAndLogin('n@example.com');
    const res = await agent
      .post('/api/v1/inbox/upload-statement')
      .attach('file', Buffer.from('%PDF fake'), { filename: 'statement.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(200);
    expect(res.body.data.created).toBe(1);

    const listRes = await agent.get('/api/v1/inbox');
    expect(listRes.body.data.candidates).toHaveLength(1);
    expect(listRes.body.data.candidates[0].rawSource).toBe('pdf');

    const candidateId = listRes.body.data.candidates[0]._id;
    const confirmRes = await agent.post(`/api/v1/inbox/${candidateId}/confirm`);
    expect(confirmRes.body.data.transaction.source).toBe('pdf_import');
  });

  it('skips a statement row that duplicates a transaction already imported via Gmail', async () => {
    const agent = await registerAndLogin('o@example.com');

    // Import and confirm a transaction via the Gmail flow first.
    await agent.post('/api/v1/inbox/gmail/connect').send({ code: 'auth-code-123' });
    await agent.post('/api/v1/inbox/sync-gmail'); // creates a SWIGGY ₹487 expense candidate (fakeGmailAdapter's default)
    const gmailCandidateId = (await agent.get('/api/v1/inbox')).body.data.candidates[0]._id;
    await agent.post(`/api/v1/inbox/${gmailCandidateId}/confirm`);

    // Now "upload a statement" whose one row is the same transaction.
    const sameTransactionRow = {
      extractedAmount: 487, extractedType: 'expense', extractedMerchant: 'SWIGGY',
      extractedDate: new Date(), confidence: 'high', rawLine: '01/08/26 ...', rowKey: 'pdf-row-dup',
    };
    inboxService.pdfAdapter = fakePdfAdapter([sameTransactionRow]);

    const uploadRes = await agent
      .post('/api/v1/inbox/upload-statement')
      .attach('file', Buffer.from('%PDF fake'), { filename: 'statement.pdf', contentType: 'application/pdf' });

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.duplicate).toBe(1);
    expect(uploadRes.body.data.created).toBe(0);
  });
});
