const { analyzeConcentration, CONCENTRATION_THRESHOLD_PCT } = require('../analytics/concentrationAnalyzer');

describe('analyzeConcentration', () => {
  it('groups by sector and computes percentage share, sorted largest first', () => {
    const holdings = [
      { sector: 'Financials', assetClass: 'equity', currentValue: 60000 },
      { sector: 'IT', assetClass: 'equity', currentValue: 30000 },
      { sector: 'Financials', assetClass: 'equity', currentValue: 10000 },
    ];
    const result = analyzeConcentration(holdings);

    expect(result.bySector[0]).toMatchObject({ name: 'Financials', value: 70000, pct: 70 });
    expect(result.bySector[1]).toMatchObject({ name: 'IT', value: 30000, pct: 30 });
  });

  it('flags concentration when the top sector exceeds the threshold', () => {
    const holdings = [
      { sector: 'Financials', assetClass: 'equity', currentValue: 70000 },
      { sector: 'IT', assetClass: 'equity', currentValue: 30000 },
    ];
    const result = analyzeConcentration(holdings);

    expect(result.topSector.pct).toBe(70);
    expect(result.thresholdPct).toBe(CONCENTRATION_THRESHOLD_PCT);
    expect(result.isConcentrated).toBe(true);
  });

  it('does not flag a well-diversified portfolio', () => {
    const holdings = [
      { sector: 'Financials', assetClass: 'equity', currentValue: 25000 },
      { sector: 'IT', assetClass: 'equity', currentValue: 25000 },
      { sector: 'Energy', assetClass: 'equity', currentValue: 25000 },
      { sector: 'Healthcare', assetClass: 'equity', currentValue: 25000 },
    ];
    expect(analyzeConcentration(holdings).isConcentrated).toBe(false);
  });

  it('groups holdings missing a sector under "Other"', () => {
    const holdings = [{ sector: null, assetClass: 'equity', currentValue: 100 }];
    expect(analyzeConcentration(holdings).bySector[0].name).toBe('Other');
  });

  it('returns null topSector for an empty portfolio, never concentrated', () => {
    const result = analyzeConcentration([]);
    expect(result.topSector).toBeNull();
    expect(result.isConcentrated).toBe(false);
  });
});
