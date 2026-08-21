const { detectRecurringExpenses } = require('../analytics/recurringExpenseDetector');

function tx(description, amount, dateStr, overrides = {}) {
  return { description, amount, date: dateStr, type: 'expense', category: 'Bills & Utilities', ...overrides };
}

describe('detectRecurringExpenses', () => {
  it('flags a description appearing 3+ times roughly one month apart', () => {
    const transactions = [
      tx('Netflix Subscription', 649, '2026-05-15'),
      tx('Netflix Subscription', 649, '2026-06-15'),
      tx('Netflix Subscription', 649, '2026-07-15'),
      tx('Netflix Subscription', 649, '2026-08-14'),
    ];
    const result = detectRecurringExpenses(transactions);

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ description: 'Netflix Subscription', occurrences: 4, averageAmount: 649 });
  });

  it('does not flag fewer than 3 occurrences', () => {
    const transactions = [
      tx('Gym Membership', 1500, '2026-06-01'),
      tx('Gym Membership', 1500, '2026-07-01'),
    ];
    expect(detectRecurringExpenses(transactions)).toHaveLength(0);
  });

  it('does not flag an irregular cadence (not roughly monthly)', () => {
    const transactions = [
      tx('Amazon Order', 999, '2026-06-01'),
      tx('Amazon Order', 1200, '2026-06-05'), // 4 days later — not monthly
      tx('Amazon Order', 800, '2026-06-20'),
    ];
    expect(detectRecurringExpenses(transactions)).toHaveLength(0);
  });

  it('does not flag inconsistent gaps even if the average happens to land near a month', () => {
    const transactions = [
      tx('Random Store', 500, '2026-01-01'),
      tx('Random Store', 500, '2026-01-05'), // 4-day gap
      tx('Random Store', 500, '2026-03-10'), // ~64-day gap — average ~34 days, but wildly inconsistent
    ];
    expect(detectRecurringExpenses(transactions)).toHaveLength(0);
  });

  it('ignores income transactions', () => {
    const transactions = [
      tx('Salary', 60000, '2026-06-01', { type: 'income' }),
      tx('Salary', 60000, '2026-07-01', { type: 'income' }),
      tx('Salary', 60000, '2026-08-01', { type: 'income' }),
    ];
    expect(detectRecurringExpenses(transactions)).toHaveLength(0);
  });

  it('matches descriptions case-insensitively and trims whitespace', () => {
    const transactions = [
      tx('  Rent  ', 15000, '2026-05-01'),
      tx('rent', 15000, '2026-06-01'),
      tx('RENT', 15000, '2026-07-01'),
    ];
    expect(detectRecurringExpenses(transactions)).toHaveLength(1);
  });

  it('estimates the next expected date from the average gap', () => {
    const transactions = [
      tx('Rent', 15000, '2026-06-01'),
      tx('Rent', 15000, '2026-07-01'),
      tx('Rent', 15000, '2026-08-01'),
    ];
    const [result] = detectRecurringExpenses(transactions);
    const daysSinceLast = (result.nextExpectedDate.getTime() - new Date('2026-08-01').getTime()) / (1000 * 60 * 60 * 24);
    expect(daysSinceLast).toBeGreaterThan(25);
    expect(daysSinceLast).toBeLessThan(35);
  });
});
