const { analyzeGoals } = require('../analytics/goalAnalyzer');

describe('analyzeGoals', () => {
  it('counts goals by status and excludes no-deadline goals from pctOnTrack', () => {
    const goals = [
      { status: 'on_track' },
      { status: 'on_track' },
      { status: 'at_risk' },
      { status: 'behind' },
      { status: null }, // no target date
    ];
    const result = analyzeGoals(goals);

    expect(result).toMatchObject({ total: 5, onTrack: 2, atRisk: 1, behind: 1, noDeadline: 1 });
    expect(result.pctOnTrack).toBeCloseTo(50, 5); // 2 of 4 goals-with-deadlines
  });

  it('returns null pctOnTrack when no goal has a deadline', () => {
    const result = analyzeGoals([{ status: null }, { status: null }]);
    expect(result.pctOnTrack).toBeNull();
  });

  it('handles an empty goal list', () => {
    expect(analyzeGoals([])).toMatchObject({ total: 0, onTrack: 0, atRisk: 0, behind: 0, noDeadline: 0, pctOnTrack: null });
  });
});
