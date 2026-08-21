// Pure computation — no DB access, no Gemini call, ever. Same hard rule as
// financialHealthScore.service.js (17_product_strategy.md §7/§10): every
// number here is computed by our own code; Gemini only ever narrates an
// already-computed score. portfolio.service.js fetches the raw data and
// calls these functions.

const { linearScore } = require('../analytics/mathUtils');
const {
  DIVERSIFICATION_MIN_CONCENTRATION_PCT,
  DIVERSIFICATION_MAX_CONCENTRATION_PCT,
} = require('./financialHealthScore.service');

// Illustrative target bands, same "tune once real usage exists" status as
// financialHealthScore.service.js's own constants — not yet validated
// against real data.
const PERFORMANCE_ALPHA_FLOOR_PCT = -5; // alpha (portfolio return - NIFTY50 return) <= this => 0
const PERFORMANCE_ALPHA_CEILING_PCT = 5; // alpha >= this => perfect Performance sub-score
const RISK_DISPERSION_CEILING_PCT = 50; // dispersion (std dev of holdings' P&L%, see portfolioAnalyzer.js) >= this => 0

const SUB_SCORE_WEIGHTS = {
  diversification: 40,
  performance: 30,
  risk: 30,
};

// Reuses the exact same concentration bands as the Financial Health Score's
// own Diversification sub-score — both ask the identical question ("how
// concentrated is the top sector"), so a second opinion on the same metric
// would just be inconsistency, not a real distinction.
function computeDiversificationSubScore(topSectorConcentrationPct) {
  return linearScore(topSectorConcentrationPct, DIVERSIFICATION_MAX_CONCENTRATION_PCT, DIVERSIFICATION_MIN_CONCENTRATION_PCT);
}

function computePerformanceSubScore(alpha) {
  return linearScore(alpha, PERFORMANCE_ALPHA_FLOOR_PCT, PERFORMANCE_ALPHA_CEILING_PCT);
}

// Lower dispersion (holdings' P&L% clustered together, not wildly spread) scores
// higher — same documented "dispersion, not true volatility" simplification as
// portfolioAnalyzer.js's own analyzePortfolioReturns().
function computeRiskSubScore(dispersion) {
  return linearScore(dispersion, RISK_DISPERSION_CEILING_PCT, 0);
}

/**
 * @param {object} inputs
 * @param {?number} inputs.topSectorConcentrationPct - null when there are no holdings
 * @param {?number} inputs.alpha - null when the benchmark comparison is unavailable
 * @param {number} inputs.dispersion
 */
function computePortfolioHealthScore({ topSectorConcentrationPct, alpha, dispersion }) {
  const subScores = {
    diversification: topSectorConcentrationPct === null ? null : computeDiversificationSubScore(topSectorConcentrationPct),
    performance: alpha === null ? null : computePerformanceSubScore(alpha),
    risk: computeRiskSubScore(dispersion),
  };

  // Renormalize weights across whichever sub-scores are actually present —
  // same convention as computeHealthScore's own diversification handling.
  let totalWeight = 0;
  let weightedSum = 0;
  for (const [key, score] of Object.entries(subScores)) {
    if (score === null) continue;
    weightedSum += score * SUB_SCORE_WEIGHTS[key];
    totalWeight += SUB_SCORE_WEIGHTS[key];
  }
  const overall = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : null;

  return { overall, subScores };
}

module.exports = {
  computePortfolioHealthScore,
  computeDiversificationSubScore,
  computePerformanceSubScore,
  computeRiskSubScore,
  SUB_SCORE_WEIGHTS,
  PERFORMANCE_ALPHA_FLOOR_PCT,
  PERFORMANCE_ALPHA_CEILING_PCT,
  RISK_DISPERSION_CEILING_PCT,
};
