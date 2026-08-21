// Pure — see savingsAnalyzer.js header comment for the module convention.

const { mean, standardDeviation } = require('./mathUtils');

// Exact method (documented per the sprint's own instruction to spell this
// out): for each category, compare this month's total against the mean of
// its own last N months (excluding this month). Flagged as an anomaly if
// BOTH:
//   (a) the increase is at least MIN_ABSOLUTE_INCREASE (avoids flagging a
//       ₹50 category that merely doubled to ₹100 — statistically "huge",
//       practically noise), AND
//   (b) it exceeds STD_DEV_MULTIPLIER standard deviations above the mean —
//       or, when the category's history was perfectly flat (stdDev === 0,
//       "N standard deviations above a constant" is undefined), it exceeds
//       RELATIVE_THRESHOLD_PCT instead.
const MIN_ABSOLUTE_INCREASE = 500;
const STD_DEV_MULTIPLIER = 1.5;
const RELATIVE_THRESHOLD_PCT = 30;

/**
 * @param {Record<string, number>} currentTotals - { category: thisMonthTotal }
 * @param {Record<string, number[]>} categoryHistory - { category: [older...newer monthly totals], excluding current month }
 */
function detectAnomalies(currentTotals, categoryHistory) {
  const anomalies = [];

  for (const [category, current] of Object.entries(currentTotals)) {
    const history = categoryHistory[category] || [];
    if (history.length === 0) continue; // no baseline to compare against yet

    const average = mean(history);
    const increase = current - average;
    if (increase < MIN_ABSOLUTE_INCREASE) continue;

    const stdDev = standardDeviation(history);
    const isAnomaly = stdDev > 0
      ? current > average + STD_DEV_MULTIPLIER * stdDev
      : average > 0 && current > average * (1 + RELATIVE_THRESHOLD_PCT / 100);

    if (isAnomaly) {
      anomalies.push({
        category,
        current,
        average,
        increase,
        increasePct: average > 0 ? (increase / average) * 100 : null,
      });
    }
  }

  anomalies.sort((a, b) => b.increase - a.increase);
  return anomalies;
}

module.exports = { detectAnomalies, MIN_ABSOLUTE_INCREASE, STD_DEV_MULTIPLIER, RELATIVE_THRESHOLD_PCT };
