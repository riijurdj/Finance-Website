// Pure — see savingsAnalyzer.js header comment for the module convention.
// groupBy mirrors client/src/pages/Portfolio.jsx's existing sector/asset-class
// grouping logic, moved server-side so the same breakdown can also feed the
// Health Score's Diversification sub-score.

// Illustrative — no single sector/asset class "should" exceed this share of
// a diversified portfolio; a common rule-of-thumb, not a regulatory figure.
// Tune if real usage shows this flags too aggressively/leniently.
const CONCENTRATION_THRESHOLD_PCT = 30;

function groupByValue(holdings, key) {
  const totals = {};
  for (const h of holdings) {
    const label = h[key] || 'Other';
    totals[label] = (totals[label] || 0) + h.currentValue;
  }
  const totalValue = holdings.reduce((sum, h) => sum + h.currentValue, 0);
  return Object.entries(totals)
    .map(([name, value]) => ({ name, value, pct: totalValue > 0 ? (value / totalValue) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);
}

/** @param {Array<{sector: ?string, assetClass: string, currentValue: number}>} holdings */
function analyzeConcentration(holdings) {
  const bySector = groupByValue(holdings, 'sector');
  const byAssetClass = groupByValue(holdings, 'assetClass');

  const topSector = bySector[0] || null;
  const isConcentrated = !!topSector && topSector.pct > CONCENTRATION_THRESHOLD_PCT;

  return {
    bySector,
    byAssetClass,
    topSector,
    isConcentrated,
    thresholdPct: CONCENTRATION_THRESHOLD_PCT,
  };
}

module.exports = { analyzeConcentration, groupByValue, CONCENTRATION_THRESHOLD_PCT };
