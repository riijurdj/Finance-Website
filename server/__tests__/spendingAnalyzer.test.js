const { analyzeCategorySpending } = require('../analytics/spendingAnalyzer');

describe('analyzeCategorySpending', () => {
  const current = [
    { category: 'Food & Dining', total: 8240 },
    { category: 'Shopping', total: 6100 },
    { category: 'Transport', total: 2000 },
  ];
  const previous = [
    { category: 'Food & Dining', total: 5000 },
    { category: 'Shopping', total: 4000 },
    { category: 'Rent', total: 15000 },
  ];

  const result = analyzeCategorySpending(current, previous);

  it('computes the delta for a category present in both months', () => {
    const food = result.categories.find((c) => c.category === 'Food & Dining');
    expect(food).toMatchObject({ current: 8240, previous: 5000, delta: 3240 });
    expect(food.deltaPct).toBeCloseTo(64.8, 1);
  });

  it('treats a category with no prior spend as a new expense (null %, not divide-by-zero)', () => {
    const transport = result.categories.find((c) => c.category === 'Transport');
    expect(transport).toMatchObject({ current: 2000, previous: 0, delta: 2000, deltaPct: null });
  });

  it('treats a category that disappeared this month as a negative delta', () => {
    const rent = result.categories.find((c) => c.category === 'Rent');
    expect(rent).toMatchObject({ current: 0, previous: 15000, delta: -15000 });
  });

  it('sorts categories by absolute delta, largest first', () => {
    const deltas = result.categories.map((c) => Math.abs(c.delta));
    expect(deltas).toEqual([...deltas].sort((a, b) => b - a));
  });

  it('computes correct grand totals', () => {
    expect(result.totalCurrent).toBe(16340);
    expect(result.totalPrevious).toBe(24000);
    expect(result.totalDelta).toBe(-7660);
  });
});
