const {
  detectPatterns,
  normalizeMerchant,
  classifyCadence,
  computeAmountVariationPct,
  computeNextOccurrence,
  computeMonthlyEquivalent,
  computeConfidence,
  hasSubscriptionHint,
  hasRecurringBillHint,
} = require('../analytics/recurringDetector');

describe('normalizeMerchant', () => {
  it('lowercases, trims, and collapses whitespace', () => {
    expect(normalizeMerchant('  Swiggy Order  ')).toBe('swiggy order');
  });

  it('strips a trailing reference-number marker', () => {
    expect(normalizeMerchant('Netflix #1234')).toBe('netflix');
  });

  it('strips long digit runs (transaction reference numbers)', () => {
    expect(normalizeMerchant('SWIGGY*ORDER 998231445')).toBe('swiggy order');
  });

  it('strips punctuation so differently-punctuated descriptions still group together', () => {
    expect(normalizeMerchant('SWIGGY*ORDER #48213')).toBe(normalizeMerchant('Swiggy Order 48213'));
  });

  it('returns an empty string for null/undefined input', () => {
    expect(normalizeMerchant(null)).toBe('');
    expect(normalizeMerchant(undefined)).toBe('');
  });
});

describe('hasSubscriptionHint / hasRecurringBillHint', () => {
  it('detects a subscription keyword', () => {
    expect(hasSubscriptionHint('netflix subscription')).toBe(true);
    expect(hasSubscriptionHint('local coffee shop')).toBe(false);
  });

  it('detects a recurring-bill keyword', () => {
    expect(hasRecurringBillHint('monthly rent payment')).toBe(true);
    expect(hasRecurringBillHint('local coffee shop')).toBe(false);
  });
});

describe('classifyCadence', () => {
  it('classifies each cadence window boundary correctly', () => {
    expect(classifyCadence(5)).toBe('weekly');
    expect(classifyCadence(9)).toBe('weekly');
    expect(classifyCadence(12)).toBe('biweekly');
    expect(classifyCadence(17)).toBe('biweekly');
    expect(classifyCadence(24)).toBe('monthly');
    expect(classifyCadence(40)).toBe('monthly');
    expect(classifyCadence(75)).toBe('quarterly');
    expect(classifyCadence(110)).toBe('quarterly');
    expect(classifyCadence(330)).toBe('annual');
    expect(classifyCadence(400)).toBe('annual');
  });

  it('returns null for an interval that falls in a gap between windows', () => {
    expect(classifyCadence(10.5)).toBeNull(); // between weekly (9) and biweekly (12)
    expect(classifyCadence(1)).toBeNull();
    expect(classifyCadence(1000)).toBeNull();
  });
});

describe('computeAmountVariationPct', () => {
  it('returns 0 for identical amounts', () => {
    expect(computeAmountVariationPct([500, 500, 500])).toBe(0);
  });

  it('computes the max deviation as a percentage of the average', () => {
    // avg = 106.67, max deviation = |120 - 106.67| = 13.33 -> 12.5%
    expect(computeAmountVariationPct([100, 100, 120])).toBeCloseTo(12.5, 1);
  });

  it('returns 0 when the average is 0 (guards a divide-by-zero)', () => {
    expect(computeAmountVariationPct([0, 0])).toBe(0);
  });
});

describe('computeNextOccurrence', () => {
  const from = new Date('2026-01-15T00:00:00.000Z');

  it('advances weekly by 7 days', () => {
    expect(computeNextOccurrence(from, 'weekly').toISOString().slice(0, 10)).toBe('2026-01-22');
  });

  it('advances biweekly by 14 days', () => {
    expect(computeNextOccurrence(from, 'biweekly').toISOString().slice(0, 10)).toBe('2026-01-29');
  });

  it('advances monthly by 1 month', () => {
    expect(computeNextOccurrence(from, 'monthly').toISOString().slice(0, 10)).toBe('2026-02-15');
  });

  it('advances quarterly by 3 months', () => {
    expect(computeNextOccurrence(from, 'quarterly').toISOString().slice(0, 10)).toBe('2026-04-15');
  });

  it('advances annual by 1 year', () => {
    expect(computeNextOccurrence(from, 'annual').toISOString().slice(0, 10)).toBe('2027-01-15');
  });

  it('returns null for an unrecognized cadence', () => {
    expect(computeNextOccurrence(from, 'daily')).toBeNull();
  });
});

describe('computeMonthlyEquivalent', () => {
  it('converts each cadence to its monthly-equivalent figure', () => {
    expect(computeMonthlyEquivalent(1200, 'monthly')).toBeCloseTo(1200, 5);
    expect(computeMonthlyEquivalent(1200, 'annual')).toBeCloseTo(100, 5);
    expect(computeMonthlyEquivalent(300, 'quarterly')).toBeCloseTo(100, 5);
    expect(computeMonthlyEquivalent(100, 'weekly')).toBeCloseTo(433.33, 1);
    expect(computeMonthlyEquivalent(100, 'biweekly')).toBeCloseTo(216.67, 1);
  });

  it('returns null for an unrecognized cadence', () => {
    expect(computeMonthlyEquivalent(100, 'daily')).toBeNull();
  });
});

describe('computeConfidence', () => {
  it('returns "high" when occurrences/variation/jitter are all within the strict bounds', () => {
    const intervals = [30, 31, 29];
    expect(computeConfidence(4, 5, intervals, 30)).toBe('high');
  });

  it('returns "likely" when occurrences are below the high-confidence minimum', () => {
    const intervals = [30];
    expect(computeConfidence(2, 5, intervals, 30)).toBe('likely');
  });

  it('returns "likely" when amount variation exceeds the high-confidence threshold', () => {
    const intervals = [30, 31, 29];
    expect(computeConfidence(4, 20, intervals, 30)).toBe('likely');
  });

  it('returns "likely" when interval jitter exceeds the high-confidence threshold', () => {
    const intervals = [30, 45, 15]; // jitter of 15 days vs average
    expect(computeConfidence(4, 5, intervals, 30)).toBe('likely');
  });
});

describe('detectPatterns', () => {
  function tx(overrides) {
    return { type: 'expense', description: 'Netflix', amount: 649, date: '2026-01-01', category: 'Entertainment', ...overrides };
  }

  it('ignores income transactions entirely', () => {
    const result = detectPatterns([
      { type: 'income', description: 'Salary', amount: 60000, date: '2026-01-01' },
      { type: 'income', description: 'Salary', amount: 60000, date: '2026-02-01' },
    ]);
    expect(result).toEqual([]);
  });

  it('requires at least 2 distinct dates to consider a merchant', () => {
    const result = detectPatterns([tx({ date: '2026-01-01' })]);
    expect(result).toEqual([]);
  });

  it('detects a monthly subscription pattern with a hinted merchant (2 occurrences is enough)', () => {
    const result = detectPatterns([
      tx({ date: '2026-01-01' }),
      tx({ date: '2026-02-01' }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].normalizedMerchant).toBe('netflix');
    expect(result[0].cadence).toBe('monthly');
    expect(result[0].isSubscriptionHint).toBe(true);
    expect(result[0].isRecurringBillHint).toBe(false);
    expect(result[0].averageAmount).toBe(649);
  });

  it('rejects a hinted merchant whose amount varies beyond its threshold', () => {
    const result = detectPatterns([
      tx({ date: '2026-01-01', amount: 649 }),
      tx({ date: '2026-02-01', amount: 1000 }), // >20% variation for a subscription hint
    ]);
    expect(result).toEqual([]);
  });

  it('holds an unhinted merchant to a stricter bar: needs 3+ occurrences', () => {
    const result = detectPatterns([
      tx({ description: 'Local Grocery Store', category: 'Groceries', date: '2026-01-01', amount: 3000 }),
      tx({ description: 'Local Grocery Store', category: 'Groceries', date: '2026-02-01', amount: 3000 }),
    ]);
    expect(result).toEqual([]); // only 2 occurrences, below UNHINTED_MIN_OCCURRENCES
  });

  it('accepts an unhinted merchant with 3+ stable monthly occurrences within 3% variation', () => {
    const result = detectPatterns([
      tx({ description: 'Local Grocery Store', category: 'Groceries', date: '2026-01-01', amount: 3000 }),
      tx({ description: 'Local Grocery Store', category: 'Groceries', date: '2026-02-01', amount: 3000 }),
      tx({ description: 'Local Grocery Store', category: 'Groceries', date: '2026-03-01', amount: 3010 }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].normalizedMerchant).toBe('local grocery store');
  });

  it('rejects an unhinted weekly-cadence merchant even with stable amounts (never auto-suggest weekly grocery runs)', () => {
    const result = detectPatterns([
      tx({ description: 'Weekly Store', category: 'Groceries', date: '2026-01-01', amount: 1000 }),
      tx({ description: 'Weekly Store', category: 'Groceries', date: '2026-01-08', amount: 1000 }),
      tx({ description: 'Weekly Store', category: 'Groceries', date: '2026-01-15', amount: 1000 }),
    ]);
    expect(result).toEqual([]);
  });

  it('groups differently-formatted descriptions of the same merchant together', () => {
    const result = detectPatterns([
      tx({ description: 'NETFLIX*ORDER #48213', date: '2026-01-01' }),
      tx({ description: 'Netflix Order 998231445', date: '2026-02-01' }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].occurrences).toBe(2);
  });

  it('sorts results by descending average amount', () => {
    const result = detectPatterns([
      tx({ description: 'Netflix', date: '2026-01-01', amount: 649 }),
      tx({ description: 'Netflix', date: '2026-02-01', amount: 649 }),
      tx({ description: 'Rent', category: 'Housing', date: '2026-01-01', amount: 20000 }),
      tx({ description: 'Rent', category: 'Housing', date: '2026-02-01', amount: 20000 }),
    ]);
    expect(result).toHaveLength(2);
    expect(result[0].normalizedMerchant).toBe('rent');
    expect(result[1].normalizedMerchant).toBe('netflix');
  });
});
