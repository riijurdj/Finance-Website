const { AnalyticsService } = require('../services/analytics.service');

function makeMocks() {
  return {
    dashboardService: { getSummary: jest.fn() },
    transactionRepo: {
      getMonthlySummary: jest.fn().mockResolvedValue([]),
      getCategoryMonthlyTotals: jest.fn().mockResolvedValue([]),
      getCashFlowByMonth: jest.fn().mockResolvedValue([]),
      findRecentForUser: jest.fn().mockResolvedValue([]),
    },
    accountRepo: { findAllForUser: jest.fn().mockResolvedValue([]) },
    liabilityRepo: { findAllForUser: jest.fn().mockResolvedValue([]) },
    portfolioService: { getHoldings: jest.fn().mockResolvedValue([]) },
    snapshotRepo: {
      upsert: jest.fn().mockResolvedValue(true),
      findMostRecentBefore: jest.fn().mockResolvedValue(null),
    },
  };
}

function makeService(mocks) {
  return new AnalyticsService(
    mocks.dashboardService, mocks.transactionRepo, mocks.accountRepo,
    mocks.liabilityRepo, mocks.portfolioService, mocks.snapshotRepo
  );
}

describe('AnalyticsService.getHealthScore', () => {
  it('computes a score, captures a snapshot, and gives the first-time explanation when no prior snapshot exists', async () => {
    const mocks = makeMocks();
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 500000, assetsBreakdown: { cash: 100000, investments: 380000, other: 20000 }, liabilitiesTotal: 0,
    });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'income', category: 'Salary' }, total: 60000 },
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 12000 },
    ]);

    const service = makeService(mocks);
    const result = await service.getHealthScore('u1');

    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
    expect(result.explanation).toMatch(/first Health Score/);
    expect(mocks.snapshotRepo.upsert).toHaveBeenCalledWith('u1', expect.any(String), expect.objectContaining({ netWorth: 500000 }));
    expect(mocks.snapshotRepo.upsert).toHaveBeenCalledWith('u1', expect.any(String), expect.objectContaining({
      healthScore: result.overall, subScores: result.subScores,
    }));
  });

  it('does not tank the score for a brand-new user with zero income/expenses/accounts/holdings', async () => {
    const mocks = makeMocks();
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 0, assetsBreakdown: { cash: 0, investments: 0, other: 0 }, liabilitiesTotal: 0,
    });
    // all repos already default to empty via makeMocks()

    const service = makeService(mocks);
    const result = await service.getHealthScore('u1');

    expect(result.subScores).toEqual({
      savings: null, emergencyFund: null, debt: 100, investing: null, diversification: null, spendingControl: 100,
    });
    expect(result.overall).toBe(100);
  });

  it('produces the identical score twice for identical underlying data (determinism, end to end)', async () => {
    const mocks = makeMocks();
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 500000, assetsBreakdown: { cash: 100000, investments: 380000, other: 20000 }, liabilitiesTotal: 0,
    });
    mocks.transactionRepo.getMonthlySummary.mockResolvedValue([
      { _id: { type: 'income', category: 'Salary' }, total: 60000 },
      { _id: { type: 'expense', category: 'Food & Dining' }, total: 12000 },
    ]);

    const service = makeService(mocks);
    const first = await service.getHealthScore('u1');
    const second = await service.getHealthScore('u1');

    expect(second.overall).toBe(first.overall);
    expect(second.subScores).toEqual(first.subScores);
  });
});

describe('AnalyticsService.getNetWorthChange', () => {
  it('returns a "not enough history" message when there is no prior snapshot', async () => {
    const mocks = makeMocks();
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 500000, assetsBreakdown: { cash: 100000, investments: 380000, other: 20000 }, liabilitiesTotal: 0,
    });

    const service = makeService(mocks);
    const result = await service.getNetWorthChange('u1');

    expect(result.previousNetWorth).toBeNull();
    expect(result.change).toBeNull();
    expect(result.message).toMatch(/Not enough history/);
  });

  it('computes the change and per-bucket breakdown against the most recent prior snapshot', async () => {
    const mocks = makeMocks();
    mocks.dashboardService.getSummary.mockResolvedValue({
      netWorth: 550000, assetsBreakdown: { cash: 120000, investments: 400000, other: 30000 }, liabilitiesTotal: 0,
    });
    mocks.snapshotRepo.findMostRecentBefore.mockResolvedValue({
      date: '2026-08-01', netWorth: 500000, cash: 100000, investments: 380000, other: 20000, liabilitiesTotal: 0,
    });

    const service = makeService(mocks);
    const result = await service.getNetWorthChange('u1');

    expect(result.change).toBe(50000);
    expect(result.changePct).toBeCloseTo(10, 5);
    expect(result.breakdown).toEqual({ cash: 20000, investments: 20000, other: 10000, liabilities: 0 });
  });
});

describe('AnalyticsService.getSpendingBreakdown', () => {
  it('combines category deltas, savings trend, and recurring expenses in one response', async () => {
    const mocks = makeMocks();
    mocks.transactionRepo.getMonthlySummary
      .mockResolvedValueOnce([
        { _id: { type: 'expense', category: 'Food & Dining' }, total: 8000 },
        { _id: { type: 'income', category: 'Salary' }, total: 60000 },
      ])
      .mockResolvedValueOnce([
        { _id: { type: 'expense', category: 'Food & Dining' }, total: 5000 },
        { _id: { type: 'income', category: 'Salary' }, total: 60000 },
      ]);
    mocks.transactionRepo.findRecentForUser.mockResolvedValue([
      { description: 'Netflix', amount: 649, date: '2026-06-15', type: 'expense', category: 'Entertainment' },
      { description: 'Netflix', amount: 649, date: '2026-07-15', type: 'expense', category: 'Entertainment' },
      { description: 'Netflix', amount: 649, date: '2026-08-14', type: 'expense', category: 'Entertainment' },
    ]);

    const service = makeService(mocks);
    const result = await service.getSpendingBreakdown('u1');

    const food = result.categories.find((c) => c.category === 'Food & Dining');
    expect(food).toMatchObject({ current: 8000, previous: 5000, delta: 3000 });
    expect(result.savings.currentRate).toBeCloseTo(86.67, 1);
    expect(result.recurringExpenses).toHaveLength(1);
    expect(result.recurringExpenses[0].description).toBe('Netflix');
  });
});
