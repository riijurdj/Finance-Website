// Pure functions — no DB access, no I/O. Fed already-fetched aggregate data
// by analytics.service.js, mirroring signal.service.js's calculation-function
// export pattern for direct unit testing.

function computeSavingsRate(income, expenses) {
  if (!income || income <= 0) return 0;
  return ((income - expenses) / income) * 100;
}

/**
 * @param {{income: number, expenses: number}} currentMonth
 * @param {{income: number, expenses: number}} previousMonth
 */
function analyzeSavingsTrend(currentMonth, previousMonth) {
  const currentRate = computeSavingsRate(currentMonth.income, currentMonth.expenses);
  const previousRate = computeSavingsRate(previousMonth.income, previousMonth.expenses);
  const delta = currentRate - previousRate;

  let trend = 'flat';
  if (delta > 1) trend = 'up';
  else if (delta < -1) trend = 'down';

  return { currentRate, previousRate, delta, trend };
}

module.exports = { computeSavingsRate, analyzeSavingsTrend };
