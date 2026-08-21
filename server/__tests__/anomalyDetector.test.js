const { detectAnomalies, MIN_ABSOLUTE_INCREASE, STD_DEV_MULTIPLIER, RELATIVE_THRESHOLD_PCT } = require('../analytics/anomalyDetector');

describe('detectAnomalies', () => {
  it('flags a category whose spend exceeds mean + 1.5 std dev of its own history', () => {
    // History: 4000, 4200, 3800 -> mean=4000, stdDev=~163.3. Threshold = 4000 + 1.5*163.3 = ~4245.
    const currentTotals = { 'Food & Dining': 5120 }; // matches 28% above average, per the strategy doc's own example
    const categoryHistory = { 'Food & Dining': [4000, 4200, 3800] };

    const result = detectAnomalies(currentTotals, categoryHistory);

    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('Food & Dining');
    expect(result[0].average).toBeCloseTo(4000, 5);
    expect(result[0].increase).toBeCloseTo(1120, 5);
  });

  it('does not flag a category within normal variance', () => {
    const currentTotals = { Transport: 4100 };
    const categoryHistory = { Transport: [4000, 4200, 3800] };
    expect(detectAnomalies(currentTotals, categoryHistory)).toHaveLength(0);
  });

  it('skips categories with no history at all (nothing to compare against)', () => {
    expect(detectAnomalies({ NewCategory: 10000 }, {})).toHaveLength(0);
  });

  it('never flags an increase below the minimum absolute threshold, however large the percentage', () => {
    // 10 -> 100 is a 900% jump, but the absolute increase (90) is below MIN_ABSOLUTE_INCREASE.
    const result = detectAnomalies({ Misc: 100 }, { Misc: [10, 10, 10] });
    expect(result).toHaveLength(0);
    expect(90).toBeLessThan(MIN_ABSOLUTE_INCREASE);
  });

  it('falls back to the relative-percentage threshold when history has zero variance', () => {
    // Perfectly flat history (stdDev = 0) — "N std devs above a constant" is
    // undefined, so this must use the RELATIVE_THRESHOLD_PCT rule instead.
    const flatHistory = { Rent: [15000, 15000, 15000] };
    expect(detectAnomalies({ Rent: 15000 * (1 + RELATIVE_THRESHOLD_PCT / 100) + 1 }, flatHistory)).toHaveLength(1);
    expect(detectAnomalies({ Rent: 15000 * (1 + RELATIVE_THRESHOLD_PCT / 100) - 1 }, flatHistory)).toHaveLength(0);
  });

  it('sorts multiple anomalies by increase, largest first', () => {
    const currentTotals = { A: 10000, B: 20000 };
    const categoryHistory = { A: [1000, 1000, 1000], B: [1000, 1000, 1000] };
    const result = detectAnomalies(currentTotals, categoryHistory);
    expect(result.map((a) => a.category)).toEqual(['B', 'A']);
  });

  it('is a pure, deterministic function of its own documented constants', () => {
    expect(MIN_ABSOLUTE_INCREASE).toBe(500);
    expect(STD_DEV_MULTIPLIER).toBe(1.5);
    expect(RELATIVE_THRESHOLD_PCT).toBe(30);
  });
});
