// Tiny shared stats helpers used by more than one analyzer (portfolioAnalyzer,
// anomalyDetector) — kept here once rather than duplicated in both.

function mean(values) {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function standardDeviation(values) {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = mean(values.map((v) => (v - avg) ** 2));
  return Math.sqrt(variance);
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

// Maps `value` linearly so that `floorValue` -> 0 and `ceilingValue` -> 100,
// clamped to [0, 100]. floorValue may be greater than ceilingValue (used for
// "lower is better" metrics like debt ratio or concentration) — the algebra
// handles either direction the same way. Shared by financialHealthScore.service.js
// and portfolioHealthScore.service.js — both build a 0-100 score the same way.
function linearScore(value, floorValue, ceilingValue) {
  if (ceilingValue === floorValue) return value >= ceilingValue ? 100 : 0;
  return clamp(((value - floorValue) / (ceilingValue - floorValue)) * 100);
}

module.exports = { mean, standardDeviation, clamp, linearScore };
