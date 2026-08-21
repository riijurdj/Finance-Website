const {
  computePortfolioHealthScore,
  computeDiversificationSubScore,
  computePerformanceSubScore,
  computeRiskSubScore,
  PERFORMANCE_ALPHA_FLOOR_PCT,
  PERFORMANCE_ALPHA_CEILING_PCT,
  RISK_DISPERSION_CEILING_PCT,
} = require('../services/portfolioHealthScore.service');

describe('sub-score functions', () => {
  it('computeDiversificationSubScore: a low top-sector concentration scores near 100, a high one near 0', () => {
    expect(computeDiversificationSubScore(15)).toBe(100); // below the min-concentration floor
    expect(computeDiversificationSubScore(70)).toBe(0); // above the max-concentration ceiling
  });

  it('computePerformanceSubScore: alpha at the ceiling scores 100, at the floor scores 0, midpoint scores 50', () => {
    expect(computePerformanceSubScore(PERFORMANCE_ALPHA_CEILING_PCT)).toBe(100);
    expect(computePerformanceSubScore(PERFORMANCE_ALPHA_FLOOR_PCT)).toBe(0);
    expect(computePerformanceSubScore(0)).toBe(50);
  });

  it('computeRiskSubScore: zero dispersion scores 100, dispersion at the ceiling scores 0', () => {
    expect(computeRiskSubScore(0)).toBe(100);
    expect(computeRiskSubScore(RISK_DISPERSION_CEILING_PCT)).toBe(0);
  });
});

describe('computePortfolioHealthScore', () => {
  it('combines all 3 sub-scores into a weighted overall score', () => {
    const result = computePortfolioHealthScore({ topSectorConcentrationPct: 15, alpha: 5, dispersion: 0 });
    expect(result.subScores).toEqual({ diversification: 100, performance: 100, risk: 100 });
    expect(result.overall).toBe(100);
  });

  it('is deterministic — identical input always produces an identical output', () => {
    const input = { topSectorConcentrationPct: 35, alpha: 1.5, dispersion: 12 };
    const first = computePortfolioHealthScore(input);
    const second = computePortfolioHealthScore(input);
    expect(first).toEqual(second);
  });

  it('renormalizes weights and returns null (not 0) for performance when alpha is unavailable', () => {
    const result = computePortfolioHealthScore({ topSectorConcentrationPct: 15, alpha: null, dispersion: 0 });
    expect(result.subScores.performance).toBeNull();
    expect(result.overall).toBe(100); // still scores 100 across the remaining diversification+risk weight
  });

  it('renormalizes weights and returns null for diversification when there are no holdings', () => {
    const result = computePortfolioHealthScore({ topSectorConcentrationPct: null, alpha: 5, dispersion: 0 });
    expect(result.subScores.diversification).toBeNull();
    expect(result.overall).toBe(100);
  });
});
