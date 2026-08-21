// Pure computation — no DB access, no Gemini call, ever. Hard rule from
// 17_product_strategy.md §7/§10: every number here is computed by our own
// code; Gemini (elsewhere, in a later sprint) only ever narrates an
// already-computed score, never invents one. analytics.service.js fetches
// the raw data and calls these functions.

const { clamp, linearScore } = require('../analytics/mathUtils');

// Illustrative target bands, per the sprint's own "tune during Sprint 5"
// note — documented here so they're one place to adjust, not scattered.
const SAVINGS_TARGET_RATE_PCT = 30; // savings rate that earns a perfect Savings sub-score
const EMERGENCY_FUND_TARGET_MONTHS = 6; // months of liquid cash covering expenses for a perfect sub-score
const DEBT_RATIO_CEILING = 1; // liabilities >= 1x annual income => Debt sub-score 0
const INVESTING_TARGET_RATE_PCT = 15; // % of this month's income invested, for a perfect Investing sub-score
const DIVERSIFICATION_MIN_CONCENTRATION_PCT = 20; // top sector <= this share => perfect Diversification
const DIVERSIFICATION_MAX_CONCENTRATION_PCT = 60; // top sector >= this share => 0
const ANOMALY_PENALTY_PER_CATEGORY = 20; // Spending Control points lost per flagged anomalous category

const SUB_SCORE_WEIGHTS = {
  savings: 20,
  emergencyFund: 20,
  debt: 15,
  investing: 15,
  diversification: 15,
  spendingControl: 15,
};

const SUB_SCORE_LABELS = {
  savings: 'your savings rate',
  emergencyFund: 'your emergency fund coverage',
  debt: 'your debt level',
  investing: 'your investing rate',
  diversification: 'portfolio diversification',
  spendingControl: 'spending control',
};

function computeSavingsSubScore(savingsRatePct) {
  return linearScore(savingsRatePct, 0, SAVINGS_TARGET_RATE_PCT);
}

function computeEmergencyFundSubScore(monthsCovered) {
  return linearScore(monthsCovered, 0, EMERGENCY_FUND_TARGET_MONTHS);
}

// Simplified leverage measure: total liability balance vs. annual income —
// not a true "monthly debt payment / monthly income" DTI ratio, since not
// every liability type reliably carries a minimum-payment figure yet.
function computeDebtSubScore(liabilitiesTotal, annualIncome) {
  if (annualIncome <= 0) return liabilitiesTotal > 0 ? 0 : 100;
  const ratio = liabilitiesTotal / annualIncome;
  return linearScore(ratio, DEBT_RATIO_CEILING, 0);
}

function computeInvestingSubScore(investingRatePct) {
  return linearScore(investingRatePct, 0, INVESTING_TARGET_RATE_PCT);
}

function computeDiversificationSubScore(topSectorConcentrationPct) {
  return linearScore(topSectorConcentrationPct, DIVERSIFICATION_MAX_CONCENTRATION_PCT, DIVERSIFICATION_MIN_CONCENTRATION_PCT);
}

function computeSpendingControlSubScore(anomalyCount) {
  return clamp(100 - anomalyCount * ANOMALY_PENALTY_PER_CATEGORY);
}

/**
 * @param {object} inputs
 * @param {?number} inputs.savingsRatePct - null when the user has no income recorded yet
 * @param {?number} inputs.emergencyFundMonths - null when there's no cash or expense history to judge coverage against
 * @param {number} inputs.liabilitiesTotal
 * @param {number} inputs.annualIncome
 * @param {?number} inputs.investingRatePct - null when the user has no income recorded yet
 * @param {?number} inputs.topSectorConcentrationPct - null when the user has no holdings yet
 * @param {number} inputs.anomalyCount
 */
function computeHealthScore({
  savingsRatePct, emergencyFundMonths, liabilitiesTotal, annualIncome,
  investingRatePct, topSectorConcentrationPct, anomalyCount,
}) {
  const subScores = {
    savings: savingsRatePct === null ? null : computeSavingsSubScore(savingsRatePct),
    emergencyFund: emergencyFundMonths === null ? null : computeEmergencyFundSubScore(emergencyFundMonths),
    debt: computeDebtSubScore(liabilitiesTotal, annualIncome),
    investing: investingRatePct === null ? null : computeInvestingSubScore(investingRatePct),
    diversification: topSectorConcentrationPct === null ? null : computeDiversificationSubScore(topSectorConcentrationPct),
    spendingControl: computeSpendingControlSubScore(anomalyCount),
  };

  // Renormalize weights across whichever sub-scores are actually present —
  // diversification is excluded (not scored as 0 or 100) when there are no
  // holdings yet, since "diversified or not" doesn't apply to an empty portfolio.
  let totalWeight = 0;
  let weightedSum = 0;
  for (const [key, score] of Object.entries(subScores)) {
    if (score === null) continue;
    weightedSum += score * SUB_SCORE_WEIGHTS[key];
    totalWeight += SUB_SCORE_WEIGHTS[key];
  }
  const overall = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;

  return { overall, subScores };
}

/**
 * One-line deterministic explanation of what moved the score since the most
 * recent prior snapshot — same two inputs always produce the same sentence.
 * @param {{overall: number, subScores: object}} current
 * @param {?{date: string, healthScore: number, subScores: object}} previousSnapshot
 */
function explainScoreChange(current, previousSnapshot) {
  if (!previousSnapshot || previousSnapshot.healthScore === null || previousSnapshot.healthScore === undefined) {
    return "This is your first Health Score — check back after a few days of activity to see what's moving it.";
  }

  const delta = current.overall - previousSnapshot.healthScore;
  const direction = delta > 0 ? 'Up' : 'Down';
  const magnitude = Math.abs(delta);

  if (magnitude === 0) return `Unchanged at ${current.overall} since ${previousSnapshot.date}.`;

  let biggestMover = null;
  let biggestMoveAbs = 0;
  for (const key of Object.keys(current.subScores)) {
    const curr = current.subScores[key];
    const prev = previousSnapshot.subScores?.[key];
    if (curr === null || prev === null || prev === undefined) continue;
    const move = curr - prev;
    if (Math.abs(move) > biggestMoveAbs) {
      biggestMoveAbs = Math.abs(move);
      biggestMover = { key, move };
    }
  }

  const pointWord = magnitude === 1 ? 'point' : 'points';
  if (!biggestMover || biggestMoveAbs === 0) {
    return `${direction} ${magnitude} ${pointWord} since ${previousSnapshot.date}.`;
  }

  const subDirection = biggestMover.move > 0 ? 'improved' : 'declined';
  return `${direction} ${magnitude} ${pointWord} since ${previousSnapshot.date} — mainly because ${SUB_SCORE_LABELS[biggestMover.key]} ${subDirection}.`;
}

module.exports = {
  computeHealthScore,
  explainScoreChange,
  SUB_SCORE_WEIGHTS,
  SAVINGS_TARGET_RATE_PCT,
  EMERGENCY_FUND_TARGET_MONTHS,
  DEBT_RATIO_CEILING,
  INVESTING_TARGET_RATE_PCT,
  DIVERSIFICATION_MIN_CONCENTRATION_PCT,
  DIVERSIFICATION_MAX_CONCENTRATION_PCT,
  ANOMALY_PENALTY_PER_CATEGORY,
};
