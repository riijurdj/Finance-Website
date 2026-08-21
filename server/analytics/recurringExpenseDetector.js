// Pure — see savingsAnalyzer.js header comment for the module convention.
//
// The real version of Transaction.isRecurring, which today is only a manual
// checkbox with no detection behind it. Method: group expense transactions
// by exact-normalized description, then flag a group as recurring if it has
// at least MIN_OCCURRENCES entries whose gaps between consecutive dates
// average out to roughly a month AND are consistent (no wildly irregular
// spacing) — a one-off "same description twice by coincidence" won't have
// enough occurrences or a stable cadence to pass both checks.

const MIN_OCCURRENCES = 3;
const MONTHLY_GAP_MIN_DAYS = 25;
const MONTHLY_GAP_MAX_DAYS = 35;
const GAP_VARIANCE_TOLERANCE_DAYS = 7; // each individual gap must be within ±7 days of the group's average gap
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function normalizeDescription(description) {
  return (description || '').trim().toLowerCase();
}

function groupByDescription(transactions) {
  const groups = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    const key = normalizeDescription(tx.description);
    if (!key) continue;
    (groups[key] ||= []).push(tx);
  }
  return groups;
}

function gapsInDays(sortedTransactions) {
  const gaps = [];
  for (let i = 1; i < sortedTransactions.length; i += 1) {
    const days = (new Date(sortedTransactions[i].date).getTime() - new Date(sortedTransactions[i - 1].date).getTime()) / MS_PER_DAY;
    gaps.push(days);
  }
  return gaps;
}

/** @param {Array<{description: string, amount: number, date: string|Date, category: ?string, type: string}>} transactions */
function detectRecurringExpenses(transactions) {
  const groups = groupByDescription(transactions);
  const recurring = [];

  for (const txs of Object.values(groups)) {
    if (txs.length < MIN_OCCURRENCES) continue;

    const sorted = [...txs].sort((a, b) => new Date(a.date) - new Date(b.date));
    const gaps = gapsInDays(sorted);
    const averageGapDays = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;

    const isMonthlyCadence = averageGapDays >= MONTHLY_GAP_MIN_DAYS && averageGapDays <= MONTHLY_GAP_MAX_DAYS;
    const isConsistent = gaps.every((g) => Math.abs(g - averageGapDays) <= GAP_VARIANCE_TOLERANCE_DAYS);
    if (!isMonthlyCadence || !isConsistent) continue;

    const averageAmount = sorted.reduce((sum, t) => sum + t.amount, 0) / sorted.length;
    const lastDate = new Date(sorted[sorted.length - 1].date);

    recurring.push({
      description: sorted[0].description,
      category: sorted[0].category,
      occurrences: sorted.length,
      averageAmount,
      averageGapDays,
      lastDate,
      nextExpectedDate: new Date(lastDate.getTime() + averageGapDays * MS_PER_DAY),
    });
  }

  recurring.sort((a, b) => b.averageAmount - a.averageAmount);
  return recurring;
}

module.exports = { detectRecurringExpenses, MIN_OCCURRENCES, MONTHLY_GAP_MIN_DAYS, MONTHLY_GAP_MAX_DAYS };
