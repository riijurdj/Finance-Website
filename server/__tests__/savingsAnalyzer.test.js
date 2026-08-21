const { computeSavingsRate, analyzeSavingsTrend } = require('../analytics/savingsAnalyzer');

describe('computeSavingsRate', () => {
  it('computes (income - expenses) / income as a percentage', () => {
    expect(computeSavingsRate(60000, 42000)).toBeCloseTo(30, 5);
  });

  it('returns 0 when there is no income', () => {
    expect(computeSavingsRate(0, 5000)).toBe(0);
    expect(computeSavingsRate(-100, 5000)).toBe(0);
  });

  it('is negative when expenses exceed income', () => {
    expect(computeSavingsRate(50000, 60000)).toBeCloseTo(-20, 5);
  });
});

describe('analyzeSavingsTrend', () => {
  it('flags an improving trend when the rate rises more than 1 point', () => {
    const result = analyzeSavingsTrend({ income: 60000, expenses: 40000 }, { income: 60000, expenses: 45000 });
    expect(result.currentRate).toBeCloseTo(33.33, 1);
    expect(result.previousRate).toBeCloseTo(25, 1);
    expect(result.delta).toBeCloseTo(8.33, 1);
    expect(result.trend).toBe('up');
  });

  it('flags a declining trend when the rate falls more than 1 point', () => {
    const result = analyzeSavingsTrend({ income: 60000, expenses: 50000 }, { income: 60000, expenses: 40000 });
    expect(result.trend).toBe('down');
  });

  it('flags flat when the change is within ±1 point', () => {
    const result = analyzeSavingsTrend({ income: 60000, expenses: 42000 }, { income: 60000, expenses: 42300 });
    expect(result.trend).toBe('flat');
  });
});
