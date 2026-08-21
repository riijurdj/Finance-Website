const { ActionService } = require('../services/action.service');
const { ACTION_TYPES } = require('../config/constants');

function makeMocks() {
  return {
    auditLogRepo: {
      create: jest.fn(),
      findById: jest.fn(),
      updateById: jest.fn(),
    },
    budgetRepo: {
      removeBudgetLine: jest.fn().mockResolvedValue(true),
    },
    goalRepo: {
      requireById: jest.fn(),
    },
    transactionRepo: {
      requireById: jest.fn(),
      findNearMatches: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    expenseService: {
      getBudgets: jest.fn().mockResolvedValue({ year: 2026, month: 8, budgets: [] }),
      setBudget: jest.fn().mockResolvedValue({ category: 'Food & Dining', limit: 7000 }),
      deleteTransaction: jest.fn().mockResolvedValue(undefined),
      addTransaction: jest.fn(),
    },
    goalService: {
      addGoal: jest.fn(),
      updateGoal: jest.fn(),
      deleteGoal: jest.fn().mockResolvedValue(undefined),
    },
    featureFlagService: {
      isEnabled: jest.fn().mockResolvedValue(true),
    },
    categoryService: {
      isValidCategory: jest.fn().mockImplementation(
        (userId, category) => Promise.resolve(category !== 'Not A Category')
      ),
    },
    userRepo: {
      findByPk: jest.fn().mockResolvedValue({ aiAutoConfirm: false }),
    },
  };
}

function makeService(mocks) {
  return new ActionService(
    mocks.auditLogRepo, mocks.budgetRepo, mocks.goalRepo, mocks.transactionRepo,
    mocks.expenseService, mocks.goalService, mocks.featureFlagService, mocks.categoryService,
    mocks.userRepo
  );
}

describe('ActionService — admin kill switch (ai_actions_enabled)', () => {
  it('propose() checks the flag with a fail-open default (true), and blocks when explicitly disabled', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);
    const service = makeService(mocks);

    await expect(
      service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 5000 })
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(mocks.featureFlagService.isEnabled).toHaveBeenCalledWith('ai_actions_enabled', true);
    expect(mocks.auditLogRepo.create).not.toHaveBeenCalled();
  });

  it('confirm() also blocks when the flag is disabled', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);
    mocks.auditLogRepo.findById.mockResolvedValue({ _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() + 60000) });
    const service = makeService(mocks);

    await expect(service.confirm('u1', 'log1')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it('undo() is NOT gated — a user can always reverse an already-executed mutation', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT, payload: { category: 'Food & Dining', newLimit: 7000 },
      previousState: { previousLimit: 8000 },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.expenseService.setBudget).toHaveBeenCalledWith('u1', 'Food & Dining', 8000);
  });
});

describe('ActionService.propose — aiAutoConfirm toggle', () => {
  const PROPOSED_LOG = {
    _id: 'log1',
    status: 'proposed',
    actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT,
    payload: { category: 'Food & Dining', newLimit: 7000 },
    proposalExpiresAt: new Date(Date.now() + 60000),
  };

  it('stays "proposed" (no auto-confirm) when the user has not opted in', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.create.mockResolvedValue({ ...PROPOSED_LOG });
    const service = makeService(mocks);

    const result = await service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 7000 });

    expect(result.status).toBe('proposed');
    expect(mocks.auditLogRepo.updateById).not.toHaveBeenCalled();
  });

  it('immediately executes via the real confirm() path when aiAutoConfirm is true', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ aiAutoConfirm: true });
    mocks.auditLogRepo.create.mockResolvedValue({ ...PROPOSED_LOG });
    mocks.auditLogRepo.findById.mockResolvedValue({ ...PROPOSED_LOG });
    mocks.auditLogRepo.updateById.mockResolvedValue({
      ...PROPOSED_LOG, status: 'executed', resultState: { category: 'Food & Dining', limit: 7000 },
      undoExpiresAt: new Date(Date.now() + 60000),
    });
    const service = makeService(mocks);

    const result = await service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 7000 });

    expect(result.status).toBe('executed');
    expect(mocks.expenseService.setBudget).toHaveBeenCalledWith('u1', 'Food & Dining', 7000);
    expect(mocks.auditLogRepo.updateById).toHaveBeenCalledWith('u1', 'log1', expect.objectContaining({ status: 'executed' }));
  });

  it('falls back to the proposed state if auto-confirm fails (e.g. flag disabled mid-flight)', async () => {
    const mocks = makeMocks();
    mocks.userRepo.findByPk.mockResolvedValue({ aiAutoConfirm: true });
    mocks.featureFlagService.isEnabled.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    mocks.auditLogRepo.create.mockResolvedValue({ ...PROPOSED_LOG });
    const service = makeService(mocks);

    const result = await service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 7000 });

    expect(result.status).toBe('proposed');
    expect(mocks.auditLogRepo.updateById).not.toHaveBeenCalled();
  });
});

describe('ActionService.propose — adjust_budget_limit', () => {
  it('rejects a category outside EXPENSE_CATEGORIES', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Not A Category', newLimit: 5000 })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.auditLogRepo.create).not.toHaveBeenCalled();
  });

  it('rejects a non-positive newLimit', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 0 })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('captures the current limit as previousState.previousLimit when one exists', async () => {
    const mocks = makeMocks();
    mocks.expenseService.getBudgets.mockResolvedValue({
      year: 2026, month: 8, budgets: [{ category: 'Food & Dining', limit: 8000, spent: 6000 }],
    });
    const mockLog = { _id: 'log1', status: 'proposed' };
    mocks.auditLogRepo.create.mockResolvedValue(mockLog);

    const service = makeService(mocks);
    const result = await service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Food & Dining', newLimit: 7000 });

    expect(result).toBe(mockLog);
    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload).toEqual({ category: 'Food & Dining', newLimit: 7000 });
    expect(createArgs.previousState).toEqual({ previousLimit: 8000 });
    expect(createArgs.humanReadable).toMatch(/Food & Dining/);
    expect(createArgs.status).toBe('proposed');
  });

  it('records previousLimit: null when no budget exists yet for the category', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    await service.propose('u1', ACTION_TYPES.ADJUST_BUDGET_LIMIT, { category: 'Shopping', newLimit: 3000 });

    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.previousState).toEqual({ previousLimit: null });
  });
});

describe('ActionService.propose — create_goal', () => {
  it('rejects a missing name or non-positive targetAmount', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.propose('u1', ACTION_TYPES.CREATE_GOAL, { targetAmount: 1000 })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(service.propose('u1', ACTION_TYPES.CREATE_GOAL, { name: 'Laptop', targetAmount: 0 })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('defaults optional fields and records previousState as null (nothing to restore but a delete on undo)', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    await service.propose('u1', ACTION_TYPES.CREATE_GOAL, { name: 'Laptop', targetAmount: 80000 });

    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload).toEqual({ name: 'Laptop', targetAmount: 80000, targetDate: null, monthlyContribution: 0, category: null });
    expect(createArgs.previousState).toBeNull();
  });
});

describe('ActionService.propose — update_goal', () => {
  it('rejects an invalid goalId or an updates object with no recognized fields', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.UPDATE_GOAL, { goalId: 'not-an-id', updates: { name: 'x' } })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await expect(
      service.propose('u1', ACTION_TYPES.UPDATE_GOAL, { goalId: '507f1f77bcf86cd799439011', updates: { notAField: 1 } })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('throws NotFoundError (not a leak) when the goal is not owned by this user', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.requireById.mockRejectedValue(Object.assign(new Error('Goal not found'), { code: 'NOT_FOUND' }));
    const service = makeService(mocks);

    await expect(
      service.propose('u1', ACTION_TYPES.UPDATE_GOAL, { goalId: '507f1f77bcf86cd799439011', updates: { targetAmount: 90000 } })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(mocks.goalRepo.requireById).toHaveBeenCalledWith('u1', '507f1f77bcf86cd799439011');
  });

  it('snapshots only the changed fields into previousState.previousValues', async () => {
    const mocks = makeMocks();
    mocks.goalRepo.requireById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011', name: 'Laptop', targetAmount: 80000, currentAmount: 20000, targetDate: null, monthlyContribution: 5000, category: null,
    });
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    await service.propose('u1', ACTION_TYPES.UPDATE_GOAL, { goalId: '507f1f77bcf86cd799439011', updates: { targetAmount: 90000 } });

    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload).toEqual({ goalId: '507f1f77bcf86cd799439011', updates: { targetAmount: 90000 } });
    expect(createArgs.previousState).toEqual({ previousValues: { targetAmount: 80000 } });
    expect(createArgs.humanReadable).toMatch(/Laptop/);
  });
});

describe('ActionService.propose — delete_duplicate_transaction', () => {
  it('rejects an invalid transactionId', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, { transactionId: 'nope' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('refuses to propose deletion when the transaction was NOT flagged as a likely duplicate', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.requireById.mockResolvedValue({
      _id: '507f1f77bcf86cd799439011', amount: 450, date: new Date(), description: 'Swiggy Order', category: 'Food & Dining',
    });
    mocks.transactionRepo.findNearMatches.mockResolvedValue([]); // nothing near it at all
    const service = makeService(mocks);

    await expect(
      service.propose('u1', ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, { transactionId: '507f1f77bcf86cd799439011' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.auditLogRepo.create).not.toHaveBeenCalled();
  });

  it('proposes deletion, snapshotting the full transaction, when it IS flagged as a likely duplicate', async () => {
    const mocks = makeMocks();
    const tx = {
      _id: '507f1f77bcf86cd799439011', userId: 'u1', amount: 450, date: new Date('2026-08-10'),
      description: 'Swiggy Order', category: 'Food & Dining', type: 'expense',
    };
    mocks.transactionRepo.requireById.mockResolvedValue(tx);
    mocks.transactionRepo.findNearMatches.mockResolvedValue([
      { _id: 'other-tx-id', description: 'Swiggy Order' },
    ]);
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    await service.propose('u1', ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, { transactionId: '507f1f77bcf86cd799439011' });

    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload).toEqual({ transactionId: '507f1f77bcf86cd799439011' });
    expect(createArgs.previousState).toBe(tx);
  });

  it('excludes the transaction itself from its own near-match list (never flags itself as its own duplicate)', async () => {
    const mocks = makeMocks();
    const tx = { _id: '507f1f77bcf86cd799439011', amount: 450, date: new Date(), description: 'Swiggy Order', category: 'Food & Dining' };
    mocks.transactionRepo.requireById.mockResolvedValue(tx);
    mocks.transactionRepo.findNearMatches.mockResolvedValue([tx]); // only itself comes back
    const service = makeService(mocks);

    await expect(
      service.propose('u1', ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, { transactionId: '507f1f77bcf86cd799439011' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('ActionService.propose — add_transaction', () => {
  it('rejects an invalid type', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'refund', amount: 500 })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('rejects a non-positive amount', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'expense', amount: 0 })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('rejects an invalid category', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(
      service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'expense', amount: 500, category: 'Not A Category' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('defaults date to now when omitted, and records previousState as null (undo just deletes)', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    const before = Date.now();
    await service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'expense', amount: 500, category: 'Food & Dining', description: 'Lunch' });

    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload.type).toBe('expense');
    expect(createArgs.payload.amount).toBe(500);
    expect(createArgs.payload.category).toBe('Food & Dining');
    expect(createArgs.payload.description).toBe('Lunch');
    expect(createArgs.payload.date.getTime()).toBeGreaterThanOrEqual(before);
    expect(createArgs.previousState).toBeNull();
    expect(createArgs.humanReadable).toMatch(/Food & Dining/);
  });

  it('uses an explicitly given date and rejects an invalid one', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.create.mockResolvedValue({ _id: 'log1' });
    const service = makeService(mocks);

    await service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'income', amount: 50000, date: '2026-08-01' });
    const createArgs = mocks.auditLogRepo.create.mock.calls[0][1];
    expect(createArgs.payload.date.toISOString().slice(0, 10)).toBe('2026-08-01');

    await expect(
      service.propose('u1', ACTION_TYPES.ADD_TRANSACTION, { type: 'income', amount: 50000, date: 'not-a-date' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});

describe('ActionService.confirm', () => {
  it('throws NotFoundError when the AuditLog does not belong to this user — the cross-user check', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue(null); // userId-scoped lookup found nothing for THIS user
    const service = makeService(mocks);

    await expect(service.confirm('userB', 'log1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(mocks.auditLogRepo.findById).toHaveBeenCalledWith('userB', 'log1');
  });

  it('rejects confirming an action that is not in "proposed" status', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({ _id: 'log1', status: 'executed', proposalExpiresAt: new Date(Date.now() + 60000) });
    const service = makeService(mocks);

    await expect(service.confirm('u1', 'log1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('marks an expired proposal as expired and rejects, without executing anything', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() - 1000),
      actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT, payload: { category: 'Food & Dining', newLimit: 7000 },
    });
    const service = makeService(mocks);

    await expect(service.confirm('u1', 'log1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.auditLogRepo.updateById).toHaveBeenCalledWith('u1', 'log1', { status: 'expired' });
    expect(mocks.expenseService.setBudget).not.toHaveBeenCalled();
  });

  it('adjust_budget_limit: delegates to expenseService.setBudget and opens a 60s undo window', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT, payload: { category: 'Food & Dining', newLimit: 7000 },
    });
    mocks.auditLogRepo.updateById.mockResolvedValue({ _id: 'log1', status: 'executed' });
    const service = makeService(mocks);

    await service.confirm('u1', 'log1');

    expect(mocks.expenseService.setBudget).toHaveBeenCalledWith('u1', 'Food & Dining', 7000);
    const updateArgs = mocks.auditLogRepo.updateById.mock.calls[0][2];
    expect(updateArgs.status).toBe('executed');
    expect(updateArgs.undoExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('create_goal: delegates to goalService.addGoal', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.CREATE_GOAL, payload: { name: 'Laptop', targetAmount: 80000, targetDate: null, monthlyContribution: 0, category: null },
    });
    mocks.goalService.addGoal.mockResolvedValue({ _id: 'g1', name: 'Laptop' });
    const service = makeService(mocks);

    await service.confirm('u1', 'log1');
    expect(mocks.goalService.addGoal).toHaveBeenCalledWith('u1', {
      name: 'Laptop', targetAmount: 80000, targetDate: null, monthlyContribution: 0, category: null,
    });
  });

  it('delete_duplicate_transaction: delegates to expenseService.deleteTransaction', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, payload: { transactionId: 'tx1' },
    });
    const service = makeService(mocks);

    await service.confirm('u1', 'log1');
    expect(mocks.expenseService.deleteTransaction).toHaveBeenCalledWith('u1', 'tx1');
  });

  it('add_transaction: delegates to expenseService.addTransaction and captures the created doc as resultState', async () => {
    const mocks = makeMocks();
    const payload = { type: 'expense', amount: 500, category: 'Food & Dining', description: 'Lunch', date: new Date('2026-08-01') };
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'proposed', proposalExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADD_TRANSACTION, payload,
    });
    mocks.expenseService.addTransaction.mockResolvedValue({ _id: 'tx1', ...payload });
    const service = makeService(mocks);

    await service.confirm('u1', 'log1');
    expect(mocks.expenseService.addTransaction).toHaveBeenCalledWith('u1', payload);
    const updateArgs = mocks.auditLogRepo.updateById.mock.calls[0][2];
    expect(updateArgs.resultState).toEqual({ _id: 'tx1', ...payload });
  });
});

describe('ActionService.undo', () => {
  it('throws NotFoundError for a different user\'s action — the cross-user check', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue(null);
    const service = makeService(mocks);

    await expect(service.undo('userB', 'log1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('rejects undoing an action that was never executed', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({ _id: 'log1', status: 'proposed' });
    const service = makeService(mocks);

    await expect(service.undo('u1', 'log1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('rejects undoing after the 60s window has expired', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({ _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() - 1000) });
    const service = makeService(mocks);

    await expect(service.undo('u1', 'log1')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('adjust_budget_limit: restores the previous limit when one existed', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT, payload: { category: 'Food & Dining', newLimit: 7000 },
      previousState: { previousLimit: 8000 },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.expenseService.setBudget).toHaveBeenCalledWith('u1', 'Food & Dining', 8000);
    expect(mocks.budgetRepo.removeBudgetLine).not.toHaveBeenCalled();
    expect(mocks.auditLogRepo.updateById).toHaveBeenCalledWith('u1', 'log1', { status: 'undone' });
  });

  it('adjust_budget_limit: removes the line entirely when no prior budget existed', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADJUST_BUDGET_LIMIT, payload: { category: 'Shopping', newLimit: 3000 },
      previousState: { previousLimit: null },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.budgetRepo.removeBudgetLine).toHaveBeenCalledWith('u1', expect.any(Number), expect.any(Number), 'Shopping');
    expect(mocks.expenseService.setBudget).not.toHaveBeenCalled();
  });

  it('create_goal: deletes the goal that confirm created', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.CREATE_GOAL, resultState: { _id: 'g1', name: 'Laptop' },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.goalService.deleteGoal).toHaveBeenCalledWith('u1', 'g1');
  });

  it('update_goal: restores the previous field values', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.UPDATE_GOAL, payload: { goalId: 'g1', updates: { targetAmount: 90000 } },
      previousState: { previousValues: { targetAmount: 80000 } },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.goalService.updateGoal).toHaveBeenCalledWith('u1', 'g1', { targetAmount: 80000 });
  });

  it('delete_duplicate_transaction: recreates the transaction from its snapshot, stripping doc metadata', async () => {
    const mocks = makeMocks();
    const snapshot = {
      _id: 'tx1', userId: 'u1', createdAt: new Date(), updatedAt: new Date(), __v: 0,
      type: 'expense', amount: 450, category: 'Food & Dining', description: 'Swiggy Order', date: new Date('2026-08-10'),
    };
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION, previousState: snapshot,
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('u1', {
      type: 'expense', amount: 450, category: 'Food & Dining', description: 'Swiggy Order', date: snapshot.date,
    });
  });

  it('add_transaction: deletes the transaction that confirm created', async () => {
    const mocks = makeMocks();
    mocks.auditLogRepo.findById.mockResolvedValue({
      _id: 'log1', status: 'executed', undoExpiresAt: new Date(Date.now() + 60000),
      actionType: ACTION_TYPES.ADD_TRANSACTION, resultState: { _id: 'tx1', amount: 500 },
    });
    const service = makeService(mocks);

    await service.undo('u1', 'log1');
    expect(mocks.expenseService.deleteTransaction).toHaveBeenCalledWith('u1', 'tx1');
  });
});
