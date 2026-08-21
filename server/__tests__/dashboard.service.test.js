const { DashboardService } = require('../services/dashboard.service');

function makeMocks() {
  const portfolioService = { getSummary: jest.fn() };
  const transactionRepo = {
    getMonthlySummary: jest.fn(), getCashFlowByMonth: jest.fn(),
    findRecentTransactions: jest.fn().mockResolvedValue([]),
  };
  const accountRepo = { findAllForUser: jest.fn().mockResolvedValue([]) };
  const liabilityRepo = { findAllForUser: jest.fn().mockResolvedValue([]) };
  const recurringItemRepo = { findActiveForUser: jest.fn().mockResolvedValue([]) };
  return { portfolioService, transactionRepo, accountRepo, liabilityRepo, recurringItemRepo };
}

function makeService(mocks) {
  return new DashboardService(
    mocks.portfolioService, mocks.transactionRepo, mocks.accountRepo, mocks.liabilityRepo, mocks.recurringItemRepo
  );
}

describe('DashboardService.getSummary', () => {
  it('combines portfolio value with this month\'s income/expense and a 6-month cash flow chart', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({
      invested: 100000, currentValue: 120000, pnl: 20000, pnlPct: 20, holdingsCount: 3,
    });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 4000 },
      { _id: { type: 'income', category: 'Salary' }, total: 60000 },
    ]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([
      { _id: { year: 2026, month: 7, type: 'expense' }, total: 15000 },
      { _id: { year: 2026, month: 7, type: 'income' }, total: 55000 },
      { _id: { year: 2026, month: 8, type: 'expense' }, total: 4000 },
    ]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.portfolioValue).toBe(120000);
    expect(summary.thisMonthExpenses).toBe(4000);
    expect(summary.thisMonthIncome).toBe(60000);
    expect(summary.portfolioPnL).toEqual({ invested: 100000, current: 120000, pnl: 20000, pnlPct: 20 });
    expect(summary.cashFlowChart).toEqual([
      { month: '2026-07', income: 55000, expense: 15000 },
      { month: '2026-08', income: 0, expense: 4000 },
    ]);
  });

  it('computes real net worth as cash + investments + other assets - liabilities (17_product_strategy.md worked example: 5L stocks + 3L bank + 2L FD + 1L cash - 4L liabilities = 7L)', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({
      invested: 500000, currentValue: 500000, pnl: 0, pnlPct: 0, holdingsCount: 1,
    });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);
    mocks.accountRepo.findAllForUser.mockResolvedValue([
      { type: 'bank', balance: 300000 },
      { type: 'cash', balance: 100000 },
      { type: 'fd', balance: 200000 },
    ]);
    mocks.liabilityRepo.findAllForUser.mockResolvedValue([
      { balance: 400000 },
    ]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.netWorth).toBe(700000);
    expect(summary.assetsBreakdown).toEqual({ cash: 400000, investments: 500000, other: 200000 });
    expect(summary.liabilitiesTotal).toBe(400000);
  });

  it('computes net worth as zero-liability portfolio value only when no accounts/liabilities exist', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({
      invested: 100000, currentValue: 120000, pnl: 20000, pnlPct: 20, holdingsCount: 3,
    });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.netWorth).toBe(120000);
    expect(summary.assetsBreakdown).toEqual({ cash: 0, investments: 120000, other: 0 });
    expect(summary.liabilitiesTotal).toBe(0);
  });

  it('maps a recognized period to the right cash-flow lookback window', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    await service.getSummary('user1', 'this-month');

    expect(mocks.transactionRepo.getCashFlowByMonth).toHaveBeenCalledWith('user1', 1);
  });

  it('falls back to the default 6-month window for an unrecognized or omitted period', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    await service.getSummary('user1', 'not-a-real-period');
    expect(mocks.transactionRepo.getCashFlowByMonth).toHaveBeenCalledWith('user1', 6);

    await service.getSummary('user1', undefined);
    expect(mocks.transactionRepo.getCashFlowByMonth).toHaveBeenCalledWith('user1', 6);
  });

  it('comingUp lists only future-dated active items, soonest first, capped at 5', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const future = (daysFromNow) => new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    mocks.recurringItemRepo.findActiveForUser.mockResolvedValue([
      { _id: 'r1', name: 'Netflix', amount: 649, cadence: 'monthly', nextDate: future(10), isSubscription: true },
      { _id: 'r2', name: 'Rent', amount: 20000, cadence: 'monthly', nextDate: future(3), isSubscription: false },
      { _id: 'r3', name: 'No date set', amount: 100, cadence: 'monthly', nextDate: null, isSubscription: false },
      { _id: 'r4', name: 'Already past', amount: 100, cadence: 'monthly', nextDate: future(-5), isSubscription: false },
    ]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.comingUp).toHaveLength(2);
    expect(summary.comingUp[0]._id).toBe('r2'); // sooner (3 days out) comes first
    expect(summary.comingUp[1]._id).toBe('r1');
  });

  it('comingUp is empty when there are no active items with a future nextDate', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.comingUp).toEqual([]);
  });

  it('netWorthIsSet is false for a brand-new user with no accounts/liabilities/holdings', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.netWorthIsSet).toBe(false);
  });

  it('netWorthIsSet is true as soon as any account, liability, or holding exists', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 1 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(summary.netWorthIsSet).toBe(true);
  });

  it('recentActivity passes through the repo\'s newest-first transaction list', async () => {
    const mocks = makeMocks();
    mocks.portfolioService.getSummary.mockResolvedValue({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([]);
    mocks.transactionRepo.getCashFlowByMonth.mockResolvedValue([]);
    mocks.transactionRepo.findRecentTransactions.mockResolvedValue([
      { _id: 't1', description: 'Swiggy', amount: 450, type: 'expense', date: '2026-08-17' },
    ]);

    const service = makeService(mocks);
    const summary = await service.getSummary('user1');

    expect(mocks.transactionRepo.findRecentTransactions).toHaveBeenCalledWith('user1', 5);
    expect(summary.recentActivity).toEqual([
      { _id: 't1', description: 'Swiggy', amount: 450, type: 'expense', date: '2026-08-17' },
    ]);
  });
});
