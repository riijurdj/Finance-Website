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

describe('POST /api/v1/ai/actions/propose', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Food & Dining', newLimit: 5000 } });
    expect(res.status).toBe(401);
  });

  it('returns 400 for an unsupported action type', async () => {
    const agent = await registerAndLogin('a@example.com');
    const res = await agent.post('/api/v1/ai/actions/propose').send({ actionType: 'delete_everything', params: {} });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('proposes an adjust_budget_limit action without mutating anything yet', async () => {
    const agent = await registerAndLogin('b@example.com');
    const res = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Food & Dining', newLimit: 7000 } });

    expect(res.status).toBe(201);
    expect(res.body.data.action.status).toBe('proposed');
    expect(res.body.data.action.humanReadable).toMatch(/Food & Dining/);

    const budgets = await agent.get('/api/v1/expenses/budgets');
    expect(budgets.body.data.budgets).toHaveLength(0); // still nothing — propose never mutates
  });
});

describe('adjust_budget_limit — full propose → confirm → undo cycle', () => {
  it('confirm applies the new limit, undo restores no-budget-existed state', async () => {
    const agent = await registerAndLogin('c@example.com');

    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Shopping', newLimit: 4000 } });
    const actionId = proposeRes.body.data.action._id;

    const confirmRes = await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.action.status).toBe('executed');

    const afterConfirm = await agent.get('/api/v1/expenses/budgets');
    expect(afterConfirm.body.data.budgets.find((b) => b.category === 'Shopping').limit).toBe(4000);

    const undoRes = await agent.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    expect(undoRes.status).toBe(200);
    expect(undoRes.body.data.action.status).toBe('undone');

    const afterUndo = await agent.get('/api/v1/expenses/budgets');
    expect(afterUndo.body.data.budgets.find((b) => b.category === 'Shopping')).toBeUndefined();
  });

  it('confirm applies the new limit, undo restores the prior limit when one existed', async () => {
    const agent = await registerAndLogin('d@example.com');
    await agent.post('/api/v1/expenses/budgets').send({ category: 'Food & Dining', limit: 8000 });

    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Food & Dining', newLimit: 6000 } });
    const actionId = proposeRes.body.data.action._id;

    await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    const afterConfirm = await agent.get('/api/v1/expenses/budgets');
    expect(afterConfirm.body.data.budgets.find((b) => b.category === 'Food & Dining').limit).toBe(6000);

    await agent.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    const afterUndo = await agent.get('/api/v1/expenses/budgets');
    expect(afterUndo.body.data.budgets.find((b) => b.category === 'Food & Dining').limit).toBe(8000);
  });

  it('rejects confirming the same action twice', async () => {
    const agent = await registerAndLogin('e@example.com');
    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Health', newLimit: 2000 } });
    const actionId = proposeRes.body.data.action._id;

    await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    const secondConfirm = await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    expect(secondConfirm.status).toBe(400);
  });
});

describe('create_goal — full propose → confirm → undo cycle', () => {
  it('confirm creates the goal, undo deletes it', async () => {
    const agent = await registerAndLogin('f@example.com');

    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'create_goal', params: { name: 'New Laptop', targetAmount: 80000 } });
    const actionId = proposeRes.body.data.action._id;

    const confirmRes = await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    expect(confirmRes.status).toBe(200);
    const goalId = confirmRes.body.data.action.resultState._id;

    const afterConfirm = await agent.get('/api/v1/goals');
    expect(afterConfirm.body.data.goals).toHaveLength(1);
    expect(afterConfirm.body.data.goals[0].name).toBe('New Laptop');

    const undoRes = await agent.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    expect(undoRes.status).toBe(200);

    const afterUndo = await agent.get('/api/v1/goals');
    expect(afterUndo.body.data.goals).toHaveLength(0);
    void goalId;
  });
});

describe('delete_duplicate_transaction — full propose → confirm → undo cycle', () => {
  // Sprint 1 (Transaction Foundations) added a DB-level fingerprint guard that
  // rejects an exact-duplicate POST through the API — so the "duplicate" half
  // of this pair (representing one that slipped in some other way: a legacy
  // row from before the guard existed, an import-path edge case) has to be
  // seeded directly against the model instead of double-POSTing, matching
  // this suite's existing pattern for out-of-band data (see expense.routes.
  // test.js's copy-previous test seeding a Budget doc the API can't reach).
  async function seedDuplicatePair(agent) {
    const Transaction = require('../models/Transaction.model');
    const date = new Date().toISOString();
    await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 450, category: 'Food & Dining', description: 'Swiggy Order', date,
    });
    const me = await agent.get('/api/v1/auth/me');
    const dupe = await Transaction.create({
      userId: me.body.data.user._id,
      type: 'expense', amount: 450, category: 'Food & Dining', description: 'Swiggy Order', date,
    });
    return dupe._id.toString();
  }

  it('proposing deletion of a transaction with no near-duplicate is refused', async () => {
    const agent = await registerAndLogin('g@example.com');
    const only = await agent.post('/api/v1/expenses').send({
      type: 'expense', amount: 999, category: 'Other', description: 'One-off purchase', date: new Date().toISOString(),
    });

    const res = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'delete_duplicate_transaction', params: { transactionId: only.body.data.transaction._id } });
    expect(res.status).toBe(400);
  });

  it('confirm deletes the flagged duplicate, undo recreates it', async () => {
    const agent = await registerAndLogin('h@example.com');
    const duplicateTxId = await seedDuplicatePair(agent);

    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'delete_duplicate_transaction', params: { transactionId: duplicateTxId } });
    expect(proposeRes.status).toBe(201);
    const actionId = proposeRes.body.data.action._id;

    await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    const afterConfirm = await agent.get('/api/v1/expenses');
    expect(afterConfirm.body.data.transactions).toHaveLength(1);

    await agent.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    const afterUndo = await agent.get('/api/v1/expenses');
    expect(afterUndo.body.data.transactions).toHaveLength(2);
  });
});

describe('add_transaction — full propose → confirm → undo cycle', () => {
  it('confirm creates the transaction, undo deletes it', async () => {
    const agent = await registerAndLogin('m@example.com');

    const proposeRes = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'add_transaction', params: { type: 'expense', amount: 500, category: 'Food & Dining', description: 'Lunch' } });
    expect(proposeRes.status).toBe(201);
    expect(proposeRes.body.data.action.humanReadable).toMatch(/Food & Dining/);
    const actionId = proposeRes.body.data.action._id;

    const beforeConfirm = await agent.get('/api/v1/expenses');
    expect(beforeConfirm.body.data.transactions).toHaveLength(0); // propose never mutates

    const confirmRes = await agent.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.action.resultState.amount).toBe(500);

    const afterConfirm = await agent.get('/api/v1/expenses');
    expect(afterConfirm.body.data.transactions).toHaveLength(1);
    expect(afterConfirm.body.data.transactions[0].description).toBe('Lunch');

    const undoRes = await agent.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    expect(undoRes.status).toBe(200);

    const afterUndo = await agent.get('/api/v1/expenses');
    expect(afterUndo.body.data.transactions).toHaveLength(0);
  });

  it('rejects an invalid type or non-positive amount', async () => {
    const agent = await registerAndLogin('n@example.com');
    const badType = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'add_transaction', params: { type: 'refund', amount: 500 } });
    expect(badType.status).toBe(400);

    const badAmount = await agent
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'add_transaction', params: { type: 'expense', amount: -5 } });
    expect(badAmount.status).toBe(400);
  });
});

describe('Cross-user protection — the critical check for this sprint', () => {
  it('user B cannot confirm or undo an action proposed by user A', async () => {
    const agentA = await registerAndLogin('i@example.com');
    const agentB = await registerAndLogin('j@example.com');

    const proposeRes = await agentA
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'adjust_budget_limit', params: { category: 'Entertainment', newLimit: 1500 } });
    const actionId = proposeRes.body.data.action._id;

    const confirmByB = await agentB.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    expect(confirmByB.status).toBe(404);

    // A confirms it themselves, then B still can't undo it
    await agentA.post(`/api/v1/ai/actions/${actionId}/confirm`).send();
    const undoByB = await agentB.post(`/api/v1/ai/actions/${actionId}/undo`).send();
    expect(undoByB.status).toBe(404);

    // Prove B's failed attempts never touched A's budget
    const budgetsA = await agentA.get('/api/v1/expenses/budgets');
    expect(budgetsA.body.data.budgets.find((b) => b.category === 'Entertainment').limit).toBe(1500);
  });

  it('user B cannot propose update_goal / delete_duplicate_transaction against user A\'s data', async () => {
    const agentA = await registerAndLogin('k@example.com');
    const agentB = await registerAndLogin('l@example.com');

    const goalRes = await agentA.post('/api/v1/goals').send({ name: 'Emergency Fund', targetAmount: 300000 });
    const goalId = goalRes.body.data.goal._id;

    const updateAttempt = await agentB
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'update_goal', params: { goalId, updates: { targetAmount: 1 } } });
    expect(updateAttempt.status).toBe(404);

    const txRes = await agentA.post('/api/v1/expenses').send({
      type: 'expense', amount: 100, category: 'Other', description: 'Something', date: new Date().toISOString(),
    });
    const txId = txRes.body.data.transaction._id;

    const deleteAttempt = await agentB
      .post('/api/v1/ai/actions/propose')
      .send({ actionType: 'delete_duplicate_transaction', params: { transactionId: txId } });
    expect(deleteAttempt.status).toBe(404);
  });
});
