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

describe('POST /api/v1/expenses', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/expenses').send({ type: 'expense', amount: 100, date: '2026-08-01' });
    expect(res.status).toBe(401);
  });

  it('auto-categorizes a transaction with no category', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, description: 'Swiggy dinner', date: '2026-08-01',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.transaction.category).toBe('Food & Dining');
    expect(res.body.data.transaction.aiCategorized).toBe(true);
  });

  it('rejects an invalid category', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, category: 'Not A Real Category', date: '2026-08-01',
    });
    expect(res.status).toBe(400);
  });

  it('stores tags on creation and returns them', async () => {
    const agent = await registerAndLogin('tags@example.com');
    const res = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, category: 'Shopping', date: '2026-08-01', tags: ['weekend', 'gift'],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.transaction.tags).toEqual(['weekend', 'gift']);
  });

  it('rejects a duplicate transaction (same date/description/amount/type) with a clear validation error', async () => {
    const agent = await registerAndLogin('dup@example.com');
    const payload = { type: 'expense', amount: 450, category: 'Shopping', description: 'Amazon order', date: '2026-08-01' };

    const first = await agent.post('/api/v1/expenses').send(payload);
    expect(first.status).toBe(201);

    const second = await agent.post('/api/v1/expenses').send(payload);
    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('VALIDATION_ERROR');

    const list = await agent.get('/api/v1/expenses');
    expect(list.body.data.transactions).toHaveLength(1);
  });

  it('does not treat two different users\' identical transactions as duplicates of each other', async () => {
    const agentA = await registerAndLogin('dupA@example.com');
    const agentB = await registerAndLogin('dupB@example.com');
    const payload = { type: 'expense', amount: 450, category: 'Shopping', description: 'Amazon order', date: '2026-08-01' };

    const resA = await agentA.post('/api/v1/expenses').send(payload);
    const resB = await agentB.post('/api/v1/expenses').send(payload);
    expect(resA.status).toBe(201);
    expect(resB.status).toBe(201);
  });
});

describe('GET /api/v1/expenses', () => {
  it('paginates and only returns the requesting user\'s transactions (IDOR check)', async () => {
    const agentA = await registerAndLogin('c@example.com');
    const agentB = await registerAndLogin('d@example.com');
    await agentA.post('/api/v1/expenses').send({ type: 'expense', amount: 100, category: 'Shopping', date: '2026-08-01' });

    const resB = await agentB.get('/api/v1/expenses');
    expect(resB.body.data.transactions).toHaveLength(0);

    const resA = await agentA.get('/api/v1/expenses');
    expect(resA.body.data.transactions).toHaveLength(1);
    expect(resA.body.meta.total).toBe(1);
  });

  it('filters by category', async () => {
    const agent = await registerAndLogin('e@example.com');
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 100, category: 'Shopping', date: '2026-08-01' });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 200, category: 'Transport', date: '2026-08-01' });

    const res = await agent.get('/api/v1/expenses?category=Shopping');
    expect(res.body.data.transactions).toHaveLength(1);
    expect(res.body.data.transactions[0].category).toBe('Shopping');
  });
});

describe('PUT/DELETE /api/v1/expenses/:id', () => {
  it('returns 404 modifying another user\'s transaction', async () => {
    const agentA = await registerAndLogin('f@example.com');
    const agentB = await registerAndLogin('g@example.com');
    const created = await agentA.post('/api/v1/expenses').send({ type: 'expense', amount: 100, category: 'Shopping', date: '2026-08-01' });
    const id = created.body.data.transaction._id;

    const res = await agentB.delete(`/api/v1/expenses/${id}`);
    expect(res.status).toBe(404);
  });

  it('updates a transaction\'s tags in place', async () => {
    const agent = await registerAndLogin('tagedit@example.com');
    const created = await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 100, category: 'Shopping', date: '2026-08-01' });
    const id = created.body.data.transaction._id;

    const res = await agent.put(`/api/v1/expenses/${id}`).send({ tags: ['sale'] });
    expect(res.status).toBe(200);
    expect(res.body.data.transaction.tags).toEqual(['sale']);
  });
});

describe('GET /api/v1/expenses/summary', () => {
  it('returns thisMonth total and byCategory breakdown', async () => {
    const agent = await registerAndLogin('h@example.com');
    const now = new Date().toISOString();
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 1000, category: 'Food & Dining', date: now });
    await agent.post('/api/v1/expenses').send({ type: 'income', amount: 50000, category: 'Investments', date: now });

    const res = await agent.get('/api/v1/expenses/summary');
    expect(res.body.data.thisMonth).toBe(1000);
    expect(res.body.data.byCategory).toEqual({ 'Food & Dining': 1000 });
  });
});

describe('Budget routes', () => {
  it('sets a budget then reflects actual spend against it', async () => {
    const agent = await registerAndLogin('i@example.com');
    const now = new Date().toISOString();

    await agent.post('/api/v1/expenses/budgets').send({ category: 'Food & Dining', limit: 5000 });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 1200, category: 'Food & Dining', date: now });

    const res = await agent.get('/api/v1/expenses/budgets');
    expect(res.body.data.budgets).toEqual([{ category: 'Food & Dining', limit: 5000, spent: 1200 }]);
  });

  it('updates an existing budget line rather than duplicating it', async () => {
    const agent = await registerAndLogin('j@example.com');
    await agent.post('/api/v1/expenses/budgets').send({ category: 'Transport', limit: 1000 });
    await agent.post('/api/v1/expenses/budgets').send({ category: 'Transport', limit: 1500 });

    const res = await agent.get('/api/v1/expenses/budgets');
    expect(res.body.data.budgets).toEqual([{ category: 'Transport', limit: 1500, spent: 0 }]);
  });
});

describe('GET /api/v1/expenses?search=', () => {
  it('filters by a case-insensitive partial match on description', async () => {
    const agent = await registerAndLogin('k@example.com');
    const now = new Date().toISOString();
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 450, description: 'Swiggy dinner order', date: now });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 200, description: 'Uber ride', date: now });

    const res = await agent.get('/api/v1/expenses?search=swiggy');
    expect(res.body.data.transactions).toHaveLength(1);
    expect(res.body.data.transactions[0].description).toBe('Swiggy dinner order');
  });

  it('does not let a regex-special search string break the query', async () => {
    const agent = await registerAndLogin('l@example.com');
    const res = await agent.get('/api/v1/expenses?search=' + encodeURIComponent('(a+)+$'));
    expect(res.status).toBe(200);
    expect(res.body.data.transactions).toEqual([]);
  });
});

async function enableCsvImport() {
  const FeatureFlag = require('../models/FeatureFlag.model');
  await FeatureFlag.findOneAndUpdate(
    { key: 'csv_transaction_import_enabled' },
    { $set: { enabled: true }, $setOnInsert: { key: 'csv_transaction_import_enabled' } },
    { upsert: true }
  );
}

const SAMPLE_BANK_CSV = 'Date,Narration,Debit,Credit\n2026-08-01,Swiggy Order,450,\n2026-08-02,Salary,,50000\n';

describe('POST /api/v1/expenses/import-csv/preview', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).post('/api/v1/expenses/import-csv/preview').attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');
    expect(res.status).toBe(401);
  });

  it('returns 503 when the feature flag is off (default state)', async () => {
    const agent = await registerAndLogin('csvoff@example.com');
    const res = await agent.post('/api/v1/expenses/import-csv/preview').attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');
    expect(res.status).toBe(503);
  });

  it('returns detected headers and a suggested column mapping once enabled, writing nothing', async () => {
    await enableCsvImport();
    const agent = await registerAndLogin('csvpreview@example.com');
    const res = await agent.post('/api/v1/expenses/import-csv/preview').attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');

    expect(res.status).toBe(200);
    expect(res.body.data.headers).toEqual(['Date', 'Narration', 'Debit', 'Credit']);
    expect(res.body.data.suggestedMapping).toMatchObject({ date: 'Date', description: 'Narration', debit: 'Debit', credit: 'Credit' });

    const listRes = await agent.get('/api/v1/expenses');
    expect(listRes.body.data.transactions).toHaveLength(0);
  });
});

describe('POST /api/v1/expenses/import-csv', () => {
  it('imports rows honoring debit/credit columns, then rejects a duplicate re-import', async () => {
    await enableCsvImport();
    const agent = await registerAndLogin('csvimport@example.com');
    const mapping = JSON.stringify({ date: 'Date', description: 'Narration', debit: 'Debit', credit: 'Credit' });

    const firstRes = await agent.post('/api/v1/expenses/import-csv')
      .field('mapping', mapping)
      .attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.data).toEqual({ inserted: 2, duplicate: 0, skipped: 0 });

    const listRes = await agent.get('/api/v1/expenses');
    expect(listRes.body.data.transactions).toHaveLength(2);
    const expenseRow = listRes.body.data.transactions.find((t) => t.type === 'expense');
    expect(expenseRow.description).toBe('Swiggy Order');
    expect(expenseRow.amount).toBe(450);

    // Re-importing the exact same file should hit the fingerprint guard on every row.
    const secondRes = await agent.post('/api/v1/expenses/import-csv')
      .field('mapping', mapping)
      .attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data).toEqual({ inserted: 0, duplicate: 2, skipped: 0 });
  });

  it('returns 400 for an invalid mapping payload', async () => {
    await enableCsvImport();
    const agent = await registerAndLogin('csvbadmap@example.com');
    const res = await agent.post('/api/v1/expenses/import-csv')
      .field('mapping', 'not json')
      .attach('file', Buffer.from(SAMPLE_BANK_CSV), 'statement.csv');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/expenses/budgets/copy-previous', () => {
  it('copies last month\'s budget lines into the current month', async () => {
    const agent = await registerAndLogin('m@example.com');
    const budgetModel = require('../models/Budget.model');
    const prevMonth = new Date();
    prevMonth.setMonth(prevMonth.getMonth() - 1);

    // Seed a previous-month Budget doc directly — the API only ever manages the
    // current month, so there's no route to create historical data through.
    const me = await agent.get('/api/v1/auth/me');
    await budgetModel.create({
      userId: me.body.data.user._id,
      year: prevMonth.getFullYear(),
      month: prevMonth.getMonth() + 1,
      budgets: [{ category: 'Food & Dining', limit: 4000 }],
    });

    const res = await agent.post('/api/v1/expenses/budgets/copy-previous');
    expect(res.status).toBe(200);
    expect(res.body.data.budgets).toEqual([{ category: 'Food & Dining', limit: 4000, spent: 0 }]);
  });
});
