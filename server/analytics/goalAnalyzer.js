// Pure — see savingsAnalyzer.js header comment for the module convention.
// Operates on goals already run through goal.service.js's #withMetrics
// (each goal already carries a computed `status`) — this module just
// aggregates across the list, it doesn't recompute per-goal pace.

/** @param {Array<{status: 'on_track'|'at_risk'|'behind'|null}>} goalsWithMetrics */
function analyzeGoals(goalsWithMetrics) {
  const withDeadline = goalsWithMetrics.filter((g) => g.status !== null);
  const onTrack = withDeadline.filter((g) => g.status === 'on_track').length;
  const atRisk = withDeadline.filter((g) => g.status === 'at_risk').length;
  const behind = withDeadline.filter((g) => g.status === 'behind').length;
  const noDeadline = goalsWithMetrics.length - withDeadline.length;

  return {
    total: goalsWithMetrics.length,
    onTrack,
    atRisk,
    behind,
    noDeadline,
    pctOnTrack: withDeadline.length > 0 ? (onTrack / withDeadline.length) * 100 : null,
  };
}

module.exports = { analyzeGoals };
