/**
 * Savings rate = (income - expenses) / income, as a percentage.
 * Returns 0 when there's no income to divide by, rather than NaN/Infinity.
 */
export function calculateSavingsRate(income, expenses) {
  if (!income || income <= 0) return 0;
  return ((income - expenses) / income) * 100;
}
