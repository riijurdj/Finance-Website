const { RecurringItemService } = require('../services/recurringItem.service');

function makeMocks() {
  const recurringItemRepo = {
    findAllForUser: jest.fn(),
    findActiveForUser: jest.fn(),
    create: jest.fn(),
    updateById: jest.fn(),
    deleteById: jest.fn(),
  };
  const dismissedRepo = {
    findAllForUser: jest.fn(),
    create: jest.fn(),
    countForUser: jest.fn(),
    deleteAllForUser: jest.fn(),
  };
  const transactionRepo = { findRecentForUser: jest.fn() };
  return { recurringItemRepo, dismissedRepo, transactionRepo };
}

function makeService(mocks) {
  return new RecurringItemService(mocks.recurringItemRepo, mocks.dismissedRepo, mocks.transactionRepo);
}

function tx(overrides) {
  return { type: 'expense', description: 'Netflix', amount: 649, date: '2026-01-01', category: 'Entertainment', ...overrides };
}

describe('RecurringItemService.getSuggestions', () => {
  it('filters candidates by isSubscription hint', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findRecentForUser.mockResolvedValue([
      tx({ date: '2026-01-01' }),
      tx({ date: '2026-02-01' }),
      tx({ description: 'Rent', category: 'Housing', date: '2026-01-01', amount: 20000 }),
      tx({ description: 'Rent', category: 'Housing', date: '2026-02-01', amount: 20000 }),
    ]);
    mocks.recurringItemRepo.findActiveForUser.mockResolvedValue([]);
    mocks.dismissedRepo.findAllForUser.mockResolvedValue([]);

    const service = makeService(mocks);
    const subs = await service.getSuggestions('u1', true);
    const recurring = await service.getSuggestions('u1', false);

    expect(subs.map((s) => s.normalizedMerchant)).toEqual(['netflix']);
    expect(recurring.map((s) => s.normalizedMerchant)).toEqual(['rent']);
  });

  it('excludes a candidate whose merchant is already confirmed', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findRecentForUser.mockResolvedValue([
      tx({ date: '2026-01-01' }),
      tx({ date: '2026-02-01' }),
    ]);
    mocks.recurringItemRepo.findActiveForUser.mockResolvedValue([{ normalizedMerchant: 'netflix' }]);
    mocks.dismissedRepo.findAllForUser.mockResolvedValue([]);

    const service = makeService(mocks);
    const result = await service.getSuggestions('u1', true);
    expect(result).toEqual([]);
  });

  it('excludes a candidate whose pattern key was dismissed', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findRecentForUser.mockResolvedValue([
      tx({ date: '2026-01-01' }),
      tx({ date: '2026-02-01' }),
    ]);
    mocks.recurringItemRepo.findActiveForUser.mockResolvedValue([]);
    mocks.dismissedRepo.findAllForUser.mockResolvedValue([{ patternKey: 'netflix|monthly' }]);

    const service = makeService(mocks);
    const result = await service.getSuggestions('u1', true);
    expect(result).toEqual([]);
  });

  it('attaches a patternKey to each surviving suggestion', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.findRecentForUser.mockResolvedValue([
      tx({ date: '2026-01-01' }),
      tx({ date: '2026-02-01' }),
    ]);
    mocks.recurringItemRepo.findActiveForUser.mockResolvedValue([]);
    mocks.dismissedRepo.findAllForUser.mockResolvedValue([]);

    const service = makeService(mocks);
    const [result] = await service.getSuggestions('u1', true);
    expect(result.patternKey).toBe('netflix|monthly');
  });
});

describe('RecurringItemService.getTotals', () => {
  it('sums only active items, converted to monthly-equivalent, and derives the annual figure', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.findAllForUser.mockResolvedValue([
      { amount: 649, cadence: 'monthly', active: true, nextDate: '2026-09-01' },
      { amount: 1200, cadence: 'annual', active: true, nextDate: '2027-01-01' },
      { amount: 999, cadence: 'monthly', active: false, nextDate: '2026-08-20' }, // inactive, excluded
    ]);

    const service = makeService(mocks);
    const totals = await service.getTotals('u1', true);

    expect(totals.monthly).toBeCloseTo(649 + 100, 2);
    expect(totals.annual).toBeCloseTo((649 + 100) * 12, 2);
    expect(totals.nextExpected.nextDate).toBe('2026-09-01'); // soonest active item with a nextDate
  });

  it('returns zero totals and a null nextExpected when there are no active items', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.findAllForUser.mockResolvedValue([]);

    const service = makeService(mocks);
    const totals = await service.getTotals('u1', false);

    expect(totals).toEqual({ monthly: 0, annual: 0, nextExpected: null });
  });
});

describe('RecurringItemService.keepSuggestion', () => {
  it('creates a confirmed item with source "detected" and the suggestion\'s normalizedMerchant', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.create.mockResolvedValue({ _id: 'r1' });

    const service = makeService(mocks);
    await service.keepSuggestion('u1', true, {
      normalizedMerchant: 'netflix', patternKey: 'netflix|monthly',
      name: 'Netflix', category: 'Entertainment', amount: 649, cadence: 'monthly', nextDate: '2026-09-01',
    });

    expect(mocks.recurringItemRepo.create).toHaveBeenCalledWith('u1', expect.objectContaining({
      name: 'Netflix', amount: 649, cadence: 'monthly', isSubscription: true,
      source: 'detected', normalizedMerchant: 'netflix',
    }));
  });

  it('rejects a payload missing normalizedMerchant/patternKey', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.keepSuggestion('u1', true, { name: 'Netflix', amount: 649, cadence: 'monthly' }))
      .rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(mocks.recurringItemRepo.create).not.toHaveBeenCalled();
  });
});

describe('RecurringItemService.ignoreSuggestion', () => {
  it('requires a patternKey', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await expect(service.ignoreSuggestion('u1', undefined)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('creates a dismissed-pattern row', async () => {
    const mocks = makeMocks();
    mocks.dismissedRepo.create.mockResolvedValue({ _id: 'd1' });
    const service = makeService(mocks);
    await service.ignoreSuggestion('u1', 'netflix|monthly');
    expect(mocks.dismissedRepo.create).toHaveBeenCalledWith('u1', { patternKey: 'netflix|monthly' });
  });

  it('is idempotent — a duplicate-key error from a repeat Ignore click does not throw', async () => {
    const mocks = makeMocks();
    const dupErr = new Error('duplicate');
    dupErr.code = 11000;
    mocks.dismissedRepo.create.mockRejectedValue(dupErr);

    const service = makeService(mocks);
    await expect(service.ignoreSuggestion('u1', 'netflix|monthly')).resolves.toBeUndefined();
  });

  it('propagates a non-duplicate-key error', async () => {
    const mocks = makeMocks();
    mocks.dismissedRepo.create.mockRejectedValue(new Error('boom'));
    const service = makeService(mocks);
    await expect(service.ignoreSuggestion('u1', 'netflix|monthly')).rejects.toThrow('boom');
  });
});

describe('RecurringItemService item CRUD', () => {
  it('addItem defaults category/nextDate/account to null and stamps source "manual"', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.create.mockResolvedValue({ _id: 'r1' });
    const service = makeService(mocks);

    await service.addItem('u1', { name: 'Gym', amount: 1500, cadence: 'monthly', isSubscription: false });

    expect(mocks.recurringItemRepo.create).toHaveBeenCalledWith('u1', {
      name: 'Gym', category: null, amount: 1500, cadence: 'monthly', nextDate: null, account: null,
      isSubscription: false, source: 'manual',
    });
  });

  it('updateItem throws NotFoundError when the repo returns null (cross-user or missing id)', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.updateById.mockResolvedValue(null);
    const service = makeService(mocks);
    await expect(service.updateItem('u1', 'nope', { amount: 100 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('updateItem only forwards allowed fields', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.updateById.mockResolvedValue({ _id: 'r1', amount: 999 });
    const service = makeService(mocks);

    await service.updateItem('u1', 'r1', { amount: 999, isSubscription: true, userId: 'attacker' });

    expect(mocks.recurringItemRepo.updateById).toHaveBeenCalledWith('u1', 'r1', { amount: 999 });
  });

  it('deleteItem throws NotFoundError when nothing was deleted', async () => {
    const mocks = makeMocks();
    mocks.recurringItemRepo.deleteById.mockResolvedValue(false);
    const service = makeService(mocks);
    await expect(service.deleteItem('u1', 'nope')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('RecurringItemService.getDismissedCount / restoreIgnored', () => {
  it('getDismissedCount delegates to the repo count', async () => {
    const mocks = makeMocks();
    mocks.dismissedRepo.countForUser.mockResolvedValue(3);
    const service = makeService(mocks);
    await expect(service.getDismissedCount('u1')).resolves.toBe(3);
  });

  it('restoreIgnored deletes every dismissed pattern for the user', async () => {
    const mocks = makeMocks();
    const service = makeService(mocks);
    await service.restoreIgnored('u1');
    expect(mocks.dismissedRepo.deleteAllForUser).toHaveBeenCalledWith('u1');
  });
});
