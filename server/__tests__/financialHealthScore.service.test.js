const {
  computeHealthScore, explainScoreChange, SUB_SCORE_WEIGHTS,
} = require('../services/financialHealthScore.service');

const PERFECT_INPUTS = {
  savingsRatePct: 30, emergencyFundMonths: 6, liabilitiesTotal: 0, annualIncome: 1200000,
  investingRatePct: 15, topSectorConcentrationPct: 20, anomalyCount: 0,
};

const WORST_INPUTS = {
  savingsRatePct: 0, emergencyFundMonths: 0, liabilitiesTotal: 1200000, annualIncome: 1200000,
  investingRatePct: 0, topSectorConcentrationPct: 60, anomalyCount: 5,
};

describe('computeHealthScore', () => {
  it('is a pure, deterministic function — identical inputs always produce the identical score', () => {
    const first = computeHealthScore(PERFECT_INPUTS);
    const second = computeHealthScore(PERFECT_INPUTS);
    expect(second).toEqual(first);
  });

  it('scores every sub-score at 100 when every input hits its target band', () => {
    const { overall, subScores } = computeHealthScore(PERFECT_INPUTS);
    expect(subScores).toEqual({ savings: 100, emergencyFund: 100, debt: 100, investing: 100, diversification: 100, spendingControl: 100 });
    expect(overall).toBe(100);
  });

  it('scores every sub-score at 0 for the worst-case inputs', () => {
    const { overall, subScores } = computeHealthScore(WORST_INPUTS);
    expect(subScores).toEqual({ savings: 0, emergencyFund: 0, debt: 0, investing: 0, diversification: 0, spendingControl: 0 });
    expect(overall).toBe(0);
  });

  it('excludes the Diversification sub-score (never scores it 0 or 100) when there are no holdings', () => {
    const { subScores } = computeHealthScore({ ...PERFECT_INPUTS, topSectorConcentrationPct: null });
    expect(subScores.diversification).toBeNull();
  });

  it('renormalizes weights across present sub-scores when Diversification is excluded', () => {
    // All other sub-scores perfect, no holdings — overall should still be 100,
    // not dragged down by treating the missing sub-score as 0.
    const { overall } = computeHealthScore({ ...PERFECT_INPUTS, topSectorConcentrationPct: null });
    expect(overall).toBe(100);
  });

  it('never lets a single flagged anomaly category push Spending Control below 0', () => {
    const { subScores } = computeHealthScore({ ...PERFECT_INPUTS, anomalyCount: 10 });
    expect(subScores.spendingControl).toBe(0);
  });

  it('gives a debt-free user with no income history a perfect Debt sub-score', () => {
    const { subScores } = computeHealthScore({ ...PERFECT_INPUTS, annualIncome: 0, liabilitiesTotal: 0 });
    expect(subScores.debt).toBe(100);
  });

  it('excludes Savings/Investing/Emergency Fund (never scores them 0) when there is no underlying data yet', () => {
    const { subScores } = computeHealthScore({
      ...PERFECT_INPUTS, savingsRatePct: null, investingRatePct: null, emergencyFundMonths: null,
    });
    expect(subScores.savings).toBeNull();
    expect(subScores.investing).toBeNull();
    expect(subScores.emergencyFund).toBeNull();
  });

  it('does not give a brand-new, zero-activity user a misleadingly low overall score', () => {
    // A fresh account with no income/expenses/holdings/liabilities ever recorded —
    // only Debt (no liabilities) and Spending Control (no anomalies) can be judged,
    // and both are genuinely fine, so the overall score should reflect that instead
    // of treating the unmeasurable sub-scores as failures.
    const { overall, subScores } = computeHealthScore({
      savingsRatePct: null, emergencyFundMonths: null, liabilitiesTotal: 0, annualIncome: 0,
      investingRatePct: null, topSectorConcentrationPct: null, anomalyCount: 0,
    });
    expect(subScores).toEqual({ savings: null, emergencyFund: null, debt: 100, investing: null, diversification: null, spendingControl: 100 });
    expect(overall).toBe(100);
  });

  it('sub-score weights sum to 100', () => {
    const total = Object.values(SUB_SCORE_WEIGHTS).reduce((sum, w) => sum + w, 0);
    expect(total).toBe(100);
  });
});

describe('explainScoreChange', () => {
  const current = { overall: 78, subScores: { savings: 80, emergencyFund: 70, debt: 100, investing: 60, diversification: 90, spendingControl: 68 } };

  it('gives a first-time message when there is no prior snapshot', () => {
    expect(explainScoreChange(current, null)).toMatch(/first Health Score/);
  });

  it('is deterministic — identical current+previous always produce the identical sentence', () => {
    const previous = { date: '2026-08-10', healthScore: 74, subScores: { savings: 80, emergencyFund: 70, debt: 100, investing: 60, diversification: 90, spendingControl: 60 } };
    expect(explainScoreChange(current, previous)).toBe(explainScoreChange(current, previous));
  });

  it('names the sub-score that moved the most as the driver of an increase', () => {
    const previous = { date: '2026-08-10', healthScore: 74, subScores: { savings: 80, emergencyFund: 70, debt: 100, investing: 60, diversification: 90, spendingControl: 60 } };
    const explanation = explainScoreChange(current, previous);
    expect(explanation).toContain('Up 4 points since 2026-08-10');
    expect(explanation).toContain('spending control improved');
  });

  it('reports a decline correctly', () => {
    const previous = { date: '2026-08-10', healthScore: 85, subScores: { savings: 80, emergencyFund: 70, debt: 100, investing: 60, diversification: 90, spendingControl: 90 } };
    const explanation = explainScoreChange(current, previous);
    expect(explanation).toContain('Down 7 points since 2026-08-10');
    expect(explanation).toContain('spending control declined');
  });

  it('reports "unchanged" when the score is identical', () => {
    const previous = { date: '2026-08-10', healthScore: 78, subScores: current.subScores };
    expect(explainScoreChange(current, previous)).toBe('Unchanged at 78 since 2026-08-10.');
  });
});
