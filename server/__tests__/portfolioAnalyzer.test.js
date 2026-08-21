const { analyzePortfolioReturns, resolveBenchmarkPeriod, computeBenchmarkReturn } = require('../analytics/portfolioAnalyzer');

describe('analyzePortfolioReturns', () => {
  it('computes total invested/current/return from per-holding P&L', () => {
    const holdings = [
      { ticker: 'A.NS', currentValue: 33000, pnl: 3000, pnlPct: 10 }, // invested 30000
      { ticker: 'B.NS', currentValue: 9000, pnl: -1000, pnlPct: -10 }, // invested 10000
    ];
    const result = analyzePortfolioReturns(holdings);

    expect(result.totalCurrentValue).toBe(42000);
    expect(result.totalInvested).toBe(40000);
    expect(result.totalReturn).toBe(2000);
    expect(result.totalReturnPct).toBe(5);
  });

  it('identifies the best and worst performer by pnlPct', () => {
    const holdings = [
      { ticker: 'A.NS', currentValue: 100, pnl: 10, pnlPct: 10 },
      { ticker: 'B.NS', currentValue: 100, pnl: -20, pnlPct: -20 },
      { ticker: 'C.NS', currentValue: 100, pnl: 30, pnlPct: 30 },
    ];
    const result = analyzePortfolioReturns(holdings);

    expect(result.bestPerformer).toEqual({ ticker: 'C.NS', pnlPct: 30 });
    expect(result.worstPerformer).toEqual({ ticker: 'B.NS', pnlPct: -20 });
  });

  it('computes dispersion as the standard deviation of pnlPct across holdings', () => {
    const holdings = [
      { ticker: 'A.NS', currentValue: 100, pnl: 0, pnlPct: 10 },
      { ticker: 'B.NS', currentValue: 100, pnl: 0, pnlPct: 10 },
    ];
    // identical pnlPct -> zero spread
    expect(analyzePortfolioReturns(holdings).dispersion).toBe(0);
  });

  it('returns zeroed output for an empty portfolio', () => {
    const result = analyzePortfolioReturns([]);
    expect(result).toMatchObject({ totalInvested: 0, totalCurrentValue: 0, totalReturn: 0, totalReturnPct: 0, bestPerformer: null, worstPerformer: null, dispersion: 0 });
  });
});

describe('resolveBenchmarkPeriod', () => {
  const now = new Date('2026-08-14T00:00:00.000Z');

  it('snaps to 1m for a holding period under 45 days', () => {
    const holdings = [{ createdAt: new Date('2026-08-01T00:00:00.000Z') }];
    expect(resolveBenchmarkPeriod(holdings, now)).toBe('1m');
  });

  it('snaps to 3m for a holding period between 45 and 180 days', () => {
    const holdings = [{ createdAt: new Date('2026-06-01T00:00:00.000Z') }];
    expect(resolveBenchmarkPeriod(holdings, now)).toBe('3m');
  });

  it('defaults to 1y for a holding period beyond 180 days', () => {
    const holdings = [{ createdAt: new Date('2024-01-01T00:00:00.000Z') }];
    expect(resolveBenchmarkPeriod(holdings, now)).toBe('1y');
  });

  it('uses the EARLIEST holding across the portfolio, and prefers a transaction date over createdAt', () => {
    const holdings = [
      { createdAt: new Date('2026-08-10T00:00:00.000Z'), transactions: [{ date: new Date('2023-01-01T00:00:00.000Z') }] },
      { createdAt: new Date('2026-08-01T00:00:00.000Z') },
    ];
    expect(resolveBenchmarkPeriod(holdings, now)).toBe('1y');
  });

  it('defaults to 1y for an empty portfolio', () => {
    expect(resolveBenchmarkPeriod([], now)).toBe('1y');
  });
});

describe('computeBenchmarkReturn', () => {
  it('computes % return from the first to the last close price', () => {
    const history = [{ close: 20000 }, { close: 21000 }, { close: 22000 }];
    expect(computeBenchmarkReturn(history)).toBe(10);
  });

  it('returns null when there is fewer than 2 data points', () => {
    expect(computeBenchmarkReturn([{ close: 20000 }])).toBeNull();
    expect(computeBenchmarkReturn([])).toBeNull();
    expect(computeBenchmarkReturn(null)).toBeNull();
  });

  it('returns null rather than dividing by zero when the first close is 0', () => {
    expect(computeBenchmarkReturn([{ close: 0 }, { close: 100 }])).toBeNull();
  });
});
