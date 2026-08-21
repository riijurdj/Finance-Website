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

describe('GET /api/v1/dashboard/summary', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/dashboard/summary');
    expect(res.status).toBe(401);
  });

  it('returns a zeroed summary for a brand-new user with no holdings or transactions', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.get('/api/v1/dashboard/summary');

    expect(res.status).toBe(200);
    expect(res.body.data.netWorth).toBe(0);
    expect(res.body.data.netWorthIsSet).toBe(false);
    expect(res.body.data.thisMonthExpenses).toBe(0);
    expect(res.body.data.thisMonthIncome).toBe(0);
    expect(res.body.data.cashFlowChart).toEqual([]);
    expect(res.body.data.recentActivity).toEqual([]);
  });

  it('netWorthIsSet becomes true once the user adds an account', async () => {
    const agent = await registerAndLogin('recent@example.com');
    await agent.post('/api/v1/accounts').send({ name: 'HDFC Savings', type: 'bank', balance: 50000 });

    const res = await agent.get('/api/v1/dashboard/summary');
    expect(res.body.data.netWorthIsSet).toBe(true);
  });

  it('recentActivity lists the newest transactions first, capped at 5', async () => {
    const agent = await registerAndLogin('activity@example.com');
    for (let i = 0; i < 6; i += 1) {
      // eslint-disable-next-line no-await-in-loop -- seeding transactions sequentially so dates are distinct
      await agent.post('/api/v1/expenses').send({
        type: 'expense', amount: 100 + i, category: 'Shopping', description: `Item ${i}`,
        date: new Date(Date.now() - (6 - i) * 60 * 60 * 1000).toISOString(),
      });
    }

    const res = await agent.get('/api/v1/dashboard/summary');
    expect(res.body.data.recentActivity).toHaveLength(5);
    expect(res.body.data.recentActivity[0].description).toBe('Item 5'); // most recently dated first
  });

  it('reflects this month\'s income/expense transactions', async () => {
    const agent = await registerAndLogin('b@example.com');
    const now = new Date().toISOString();
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 2000, category: 'Shopping', date: now });
    await agent.post('/api/v1/expenses').send({ type: 'income', amount: 60000, category: 'Investments', date: now });

    const res = await agent.get('/api/v1/dashboard/summary');
    expect(res.body.data.thisMonthExpenses).toBe(2000);
    expect(res.body.data.thisMonthIncome).toBe(60000);
  });

  it('excludes a future-dated transaction from the "Last 6 Months" cash flow chart', async () => {
    // Regression test: getCashFlowByMonth() used to have no upper date bound,
    // so a single post-dated (or typo'd-year) transaction would appear as an
    // extra out-of-range month bucket, breaking the chart's own "Last N
    // Months" label — found live during Dashboard QA.
    const agent = await registerAndLogin('c@example.com');
    const now = new Date().toISOString();
    const farFuture = new Date(Date.now() + 1000 * 60 * 60 * 24 * 400).toISOString(); // ~13 months out
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 450, category: 'Shopping', date: now });
    await agent.post('/api/v1/expenses').send({ type: 'expense', amount: 999, category: 'Shopping', date: farFuture });

    const res = await agent.get('/api/v1/dashboard/summary');
    expect(res.body.data.cashFlowChart).toHaveLength(1);
    expect(res.body.data.cashFlowChart[0].expense).toBe(450);
  });
});

describe('GET /api/v1/dashboard/export', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/dashboard/export?format=xlsx');
    expect(res.status).toBe(401);
  });

  it('returns 400 for a missing or unsupported format', async () => {
    const agent = await registerAndLogin('export-invalid@example.com');
    const noFormat = await agent.get('/api/v1/dashboard/export');
    expect(noFormat.status).toBe(400);

    const badFormat = await agent.get('/api/v1/dashboard/export?format=csv');
    expect(badFormat.status).toBe(400);
  });

  it('returns a downloadable .xlsx file with real workbook content', async () => {
    const agent = await registerAndLogin('export-xlsx@example.com');
    await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 500, category: 'Shopping', description: 'Test item', date: new Date().toISOString(),
    });

    const res = await agent.get('/api/v1/dashboard/export?format=xlsx').buffer(true).parse((response, cb) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => cb(null, Buffer.concat(chunks)));
    });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(res.headers['content-disposition']).toContain('financeai-dashboard.xlsx');
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.slice(0, 2).toString()).toBe('PK'); // xlsx is a zip archive
  });

  it('returns a downloadable .pdf file', async () => {
    const agent = await registerAndLogin('export-pdf@example.com');
    const res = await agent.get('/api/v1/dashboard/export?format=pdf').buffer(true).parse((response, cb) => {
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => cb(null, Buffer.concat(chunks)));
    });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain('financeai-dashboard.pdf');
    expect(res.body.slice(0, 4).toString()).toBe('%PDF');
  });
});
