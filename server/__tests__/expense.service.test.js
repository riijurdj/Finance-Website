const { ExpenseService, buildFingerprint, findMatchingRule } = require('../services/expense.service');

function makeMocks() {
  const transactionRepo = {
    create: jest.fn(),
    updateById: jest.fn(),
    deleteById: jest.fn(),
    findAll: jest.fn(),
    getMonthlySummary: jest.fn(),
    getCashFlowByMonth: jest.fn(),
  };
  const budgetRepo = { findByMonthYear: jest.fn(), upsertBudgetLine: jest.fn() };
  const categorizer = { categorize: jest.fn() };
  const eventBus = { emit: jest.fn() };
  const ruleRepo = { findEnabledForUser: jest.fn().mockResolvedValue([]) };
  const csvAdapter = { parseCsvText: jest.fn(), detectColumns: jest.fn(), parseRow: jest.fn() };
  const featureFlagService = { isEnabled: jest.fn().mockResolvedValue(true) };
  return { transactionRepo, budgetRepo, categorizer, eventBus, ruleRepo, csvAdapter, featureFlagService };
}

function makeService(mocks) {
  return new ExpenseService(
    mocks.transactionRepo, mocks.budgetRepo, mocks.categorizer, mocks.eventBus, mocks.ruleRepo,
    mocks.csvAdapter, mocks.featureFlagService
  );
}

describe('buildFingerprint', () => {
  it('is stable across re-derivation from the same inputs', () => {
    const fp = buildFingerprint({ date: '2026-08-01', description: 'Swiggy Dinner', amount: 450, type: 'expense' });
    expect(fp).toBe(buildFingerprint({ date: '2026-08-01', description: '  swiggy dinner  ', amount: 450.0, type: 'expense' }));
  });

  it('differs by type so a same-day/amount/description income and expense never collide', () => {
    const expense = buildFingerprint({ date: '2026-08-01', description: 'Refund', amount: 100, type: 'expense' });
    const income = buildFingerprint({ date: '2026-08-01', description: 'Refund', amount: 100, type: 'income' });
    expect(expense).not.toBe(income);
  });
});

describe('findMatchingRule', () => {
  const rules = [
    { whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: 'takeout' },
    { whenText: 'Uber', thenCategory: 'Transport', thenTag: null },
  ];

  it('matches case-insensitively against the description', () => {
    expect(findMatchingRule(rules, 'SWIGGY order #123')).toEqual(rules[0]);
  });

  it('returns null when nothing matches', () => {
    expect(findMatchingRule(rules, 'Amazon purchase')).toBeNull();
  });

  it('returns null for a missing description', () => {
    expect(findMatchingRule(rules, undefined)).toBeNull();
  });
});

describe('ExpenseService.addTransaction', () => {
  it('auto-categorizes when category is missing, no rule matches, but a description is given', async () => {
    const mocks = makeMocks();
    mocks.categorizer.categorize.mockResolvedValue('Food & Dining');
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1', category: 'Food & Dining' });

    const service = makeService(mocks);
    await service.addTransaction('user1', { type: 'expense', amount: 450, description: 'Zomato order', date: '2026-08-01' });

    expect(mocks.categorizer.categorize).toHaveBeenCalledWith('Zomato order', 'user1');
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith(
      'user1',
      expect.objectContaining({ category: 'Food & Dining', aiCategorized: true, tags: [] })
    );
    expect(mocks.eventBus.emit).toHaveBeenCalledWith('transaction.created', { userId: 'user1', transactionId: 't1' });
  });

  it('skips categorization when a category is already provided', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.addTransaction('user1', { type: 'expense', amount: 450, category: 'Shopping', date: '2026-08-01' });

    expect(mocks.categorizer.categorize).not.toHaveBeenCalled();
    expect(mocks.ruleRepo.findEnabledForUser).not.toHaveBeenCalled();
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith(
      'user1',
      expect.objectContaining({ category: 'Shopping', aiCategorized: false })
    );
  });

  it('applies a matching rule\'s category and tag instead of falling back to the categorizer', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.findEnabledForUser.mockResolvedValue([
      { whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: 'takeout' },
    ]);
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.addTransaction('user1', { type: 'expense', amount: 450, description: 'Swiggy order', date: '2026-08-01' });

    expect(mocks.categorizer.categorize).not.toHaveBeenCalled();
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith(
      'user1',
      expect.objectContaining({ category: 'Food & Dining', aiCategorized: false, tags: ['takeout'] })
    );
  });

  it('merges a rule-applied tag with explicitly-given tags without duplicating', async () => {
    const mocks = makeMocks();
    mocks.ruleRepo.findEnabledForUser.mockResolvedValue([
      { whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: 'takeout' },
    ]);
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.addTransaction('user1', {
      type: 'expense', amount: 450, description: 'Swiggy order', date: '2026-08-01', tags: ['takeout', 'friday'],
    });

    expect(mocks.transactionRepo.create).toHaveBeenCalledWith(
      'user1',
      expect.objectContaining({ tags: ['takeout', 'friday'] })
    );
  });

  it('throws a ValidationError (not a raw Mongo error) on a fingerprint duplicate-key collision', async () => {
    const mocks = makeMocks();
    const dupError = new Error('E11000 duplicate key');
    dupError.code = 11000;
    mocks.transactionRepo.create.mockRejectedValue(dupError);

    const service = makeService(mocks);
    await expect(
      service.addTransaction('user1', { type: 'expense', amount: 450, category: 'Shopping', date: '2026-08-01' })
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.eventBus.emit).not.toHaveBeenCalled();
  });

  it('lets a non-duplicate-key error propagate unchanged', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.create.mockRejectedValue(new Error('connection reset'));

    const service = makeService(mocks);
    await expect(
      service.addTransaction('user1', { type: 'expense', amount: 450, category: 'Shopping', date: '2026-08-01' })
    ).rejects.toThrow('connection reset');
  });
});

describe('ExpenseService.updateTransaction / deleteTransaction', () => {
  it('throws NotFoundError when updating a transaction that is not owned by this user', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    transactionRepo.updateById.mockResolvedValue(null);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    await expect(service.updateTransaction('user1', 't1', { amount: 500 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throws NotFoundError when deleting a transaction that does not exist', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    transactionRepo.deleteById.mockResolvedValue(false);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    await expect(service.deleteTransaction('user1', 't1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('ExpenseService.getSummary', () => {
  it('computes thisMonth/lastMonth totals and ranks topCategories, expenses only', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    transactionRepo.getMonthlySummary
      .mockResolvedValueOnce([
        { _id: { type: 'expense', category: 'Food & Dining' }, total: 3000, count: 5 },
        { _id: { type: 'expense', category: 'Transport' }, total: 1000, count: 3 },
        { _id: { type: 'income', category: 'Salary' }, total: 50000, count: 1 }, // must be excluded from expense totals
      ])
      .mockResolvedValueOnce([{ _id: { type: 'expense', category: 'Food & Dining' }, total: 2500, count: 4 }]);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    const summary = await service.getSummary('user1');

    expect(summary.thisMonth).toBe(4000);
    expect(summary.lastMonth).toBe(2500);
    expect(summary.byCategory).toEqual({ 'Food & Dining': 3000, Transport: 1000 });
    expect(summary.topCategories[0]).toEqual({ category: 'Food & Dining', total: 3000 });
  });
});

describe('ExpenseService.getBudgets', () => {
  it('merges each category\'s limit with actual spend this month', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    budgetRepo.findByMonthYear.mockResolvedValue({
      budgets: [{ category: 'Food & Dining', limit: 5000 }, { category: 'Transport', limit: 2000 }],
    });
    transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 3000, count: 5 },
    ]);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    const { budgets } = await service.getBudgets('user1');

    expect(budgets).toEqual([
      { category: 'Food & Dining', limit: 5000, spent: 3000 },
      { category: 'Transport', limit: 2000, spent: 0 },
    ]);
  });

  it('returns an empty budgets array when no Budget doc exists for this month yet', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    budgetRepo.findByMonthYear.mockResolvedValue(null);
    transactionRepo.getMonthlySummary.mockResolvedValue([]);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    const { budgets } = await service.getBudgets('user1');

    expect(budgets).toEqual([]);
  });
});

describe('ExpenseService.copyBudgetsFromPreviousMonth', () => {
  it('upserts every previous-month line into the current month, then returns the fresh budgets', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    budgetRepo.findByMonthYear
      .mockResolvedValueOnce({ budgets: [{ category: 'Food & Dining', limit: 5000 }, { category: 'Transport', limit: 2000 }] }) // previous month lookup
      .mockResolvedValueOnce({ budgets: [{ category: 'Food & Dining', limit: 5000 }, { category: 'Transport', limit: 2000 }] }); // getBudgets' own current-month lookup
    budgetRepo.upsertBudgetLine.mockResolvedValue(true);
    transactionRepo.getMonthlySummary.mockResolvedValue([]);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    await service.copyBudgetsFromPreviousMonth('user1');

    expect(budgetRepo.upsertBudgetLine).toHaveBeenCalledTimes(2);
    expect(budgetRepo.upsertBudgetLine).toHaveBeenCalledWith('user1', expect.any(Number), expect.any(Number), 'Food & Dining', 5000);
    expect(budgetRepo.upsertBudgetLine).toHaveBeenCalledWith('user1', expect.any(Number), expect.any(Number), 'Transport', 2000);
  });

  it('does nothing but still returns current budgets when the previous month had none', async () => {
    const { transactionRepo, budgetRepo, categorizer, eventBus } = makeMocks();
    budgetRepo.findByMonthYear.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    transactionRepo.getMonthlySummary.mockResolvedValue([]);

    const service = new ExpenseService(transactionRepo, budgetRepo, categorizer, eventBus);
    const { budgets } = await service.copyBudgetsFromPreviousMonth('user1');

    expect(budgetRepo.upsertBudgetLine).not.toHaveBeenCalled();
    expect(budgets).toEqual([]);
  });
});

describe('ExpenseService.previewCsvImport', () => {
  it('throws ServiceUnavailableError when the feature flag is off', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);

    const service = makeService(mocks);
    await expect(service.previewCsvImport('Date,Amount\n2026-08-01,100')).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(mocks.featureFlagService.isEnabled).toHaveBeenCalledWith('csv_transaction_import_enabled', false);
  });

  it('returns headers, suggested mapping, and up to 3 sample rows without writing anything', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({
      headers: ['Date', 'Amount'],
      rows: [{ Date: '1' }, { Date: '2' }, { Date: '3' }, { Date: '4' }],
    });
    mocks.csvAdapter.detectColumns.mockReturnValue({ date: 'Date', amount: 'Amount' });

    const service = makeService(mocks);
    const result = await service.previewCsvImport('csv text');

    expect(result.headers).toEqual(['Date', 'Amount']);
    expect(result.suggestedMapping).toEqual({ date: 'Date', amount: 'Amount' });
    expect(result.sampleRows).toHaveLength(3);
    expect(mocks.transactionRepo.create).not.toHaveBeenCalled();
  });
});

describe('ExpenseService.importFromCsv', () => {
  const mapping = { date: 'Date', description: 'Description', amount: 'Amount' };

  it('throws ServiceUnavailableError when the feature flag is off', async () => {
    const mocks = makeMocks();
    mocks.featureFlagService.isEnabled.mockResolvedValue(false);

    const service = makeService(mocks);
    await expect(service.importFromCsv('user1', 'csv text', mapping)).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
  });

  it('inserts a valid row, counts a duplicate-key rejection, and skips an unparseable row', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({
      rows: [{ row: 'good' }, { row: 'dup' }, { row: 'bad' }],
    });
    mocks.csvAdapter.parseRow
      .mockReturnValueOnce({ date: new Date('2026-08-01'), description: 'Groceries', amount: 500, type: 'expense', category: 'Groceries', account: null })
      .mockReturnValueOnce({ date: new Date('2026-08-02'), description: 'Rent', amount: 20000, type: 'expense', category: 'Rent', account: null })
      .mockReturnValueOnce(null); // unparseable row
    const dupError = new Error('E11000 duplicate key');
    dupError.code = 11000;
    mocks.transactionRepo.create
      .mockResolvedValueOnce({ _id: 't1' })
      .mockRejectedValueOnce(dupError);

    const service = makeService(mocks);
    const counts = await service.importFromCsv('user1', 'csv text', mapping);

    expect(counts).toEqual({ inserted: 1, duplicate: 1, skipped: 1 });
    expect(mocks.eventBus.emit).toHaveBeenCalledTimes(1);
    expect(mocks.eventBus.emit).toHaveBeenCalledWith('transaction.created', { userId: 'user1', transactionId: 't1' });
  });

  it('applies a matching enabled rule\'s category/tag when the CSV row has no category column value', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({ rows: [{ row: '1' }] });
    mocks.csvAdapter.parseRow.mockReturnValue({
      date: new Date('2026-08-01'), description: 'Swiggy order', amount: 450, type: 'expense', category: null, account: null,
    });
    mocks.ruleRepo.findEnabledForUser.mockResolvedValue([{ whenText: 'Swiggy', thenCategory: 'Food & Dining', thenTag: 'takeout' }]);
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.importFromCsv('user1', 'csv text', mapping);

    expect(mocks.categorizer.categorize).not.toHaveBeenCalled();
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('user1', expect.objectContaining({
      category: 'Food & Dining', tags: ['takeout'], source: 'csv_import',
    }));
  });

  it('falls back to "Other" when there is no category, no matching rule, and no description to auto-categorize from', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({ rows: [{ row: '1' }] });
    mocks.csvAdapter.parseRow.mockReturnValue({
      date: new Date('2026-08-01'), description: null, amount: 100, type: 'expense', category: null, account: null,
    });
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.importFromCsv('user1', 'csv text', mapping);

    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('user1', expect.objectContaining({ category: 'Other' }));
  });

  it('ignores an unrecognized category value from the CSV rather than saving an invalid one', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({ rows: [{ row: '1' }] });
    mocks.csvAdapter.parseRow.mockReturnValue({
      date: new Date('2026-08-01'), description: 'Swiggy', amount: 100, type: 'expense', category: 'Not A Real Category', account: null,
    });
    mocks.categorizer.categorize.mockResolvedValue('Food & Dining');
    mocks.transactionRepo.create.mockResolvedValue({ _id: 't1' });

    const service = makeService(mocks);
    await service.importFromCsv('user1', 'csv text', mapping);

    expect(mocks.categorizer.categorize).toHaveBeenCalled(); // fell through to auto-categorization
    expect(mocks.transactionRepo.create).toHaveBeenCalledWith('user1', expect.objectContaining({ category: 'Food & Dining' }));
  });

  it('counts a non-duplicate-key creation error as skipped rather than aborting the whole import', async () => {
    const mocks = makeMocks();
    mocks.csvAdapter.parseCsvText.mockReturnValue({ rows: [{ row: '1' }, { row: '2' }] });
    mocks.csvAdapter.parseRow
      .mockReturnValueOnce({ date: new Date('2026-08-01'), description: 'A', amount: 100, type: 'expense', category: 'Other', account: null })
      .mockReturnValueOnce({ date: new Date('2026-08-02'), description: 'B', amount: 200, type: 'expense', category: 'Other', account: null });
    mocks.transactionRepo.create
      .mockRejectedValueOnce(new Error('connection reset'))
      .mockResolvedValueOnce({ _id: 't2' });

    const service = makeService(mocks);
    const counts = await service.importFromCsv('user1', 'csv text', mapping);

    expect(counts).toEqual({ inserted: 1, duplicate: 0, skipped: 1 });
  });
});
