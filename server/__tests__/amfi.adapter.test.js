const { parseNAVText } = require('../adapters/amfi.adapter');

describe('parseNAVText', () => {
  it('parses real data rows keyed by scheme code', () => {
    const text = [
      'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date',
      '119551;INF209K01157;-;Test Growth Fund - Growth;45.6700;01-Aug-2026',
      '119552;INF209K01165;-;Test Dividend Fund - IDCW;12.3400;01-Aug-2026',
    ].join('\n');

    const result = parseNAVText(text);

    expect(result['119551']).toEqual({ schemeName: 'Test Growth Fund - Growth', nav: 45.67, date: '01-Aug-2026' });
    expect(result['119552'].nav).toBe(12.34);
  });

  it('skips blank lines and category section headers', () => {
    const text = [
      '',
      'Open Ended Schemes(Non-Interval Fund) - Debt Scheme - Others',
      '',
      '119551;INF209K01157;-;Test Fund - Growth;45.6700;01-Aug-2026',
    ].join('\n');

    const result = parseNAVText(text);
    expect(Object.keys(result)).toEqual(['119551']);
  });

  it('skips a row whose NAV column is not a real number (e.g. still "N.A.")', () => {
    const text = '119551;INF209K01157;-;Test Fund - Growth;N.A.;01-Aug-2026';
    expect(parseNAVText(text)).toEqual({});
  });

  it('skips a row whose scheme code is not purely numeric', () => {
    const text = 'Scheme Code;ISIN;ISIN2;Scheme Name;Net Asset Value;Date';
    expect(parseNAVText(text)).toEqual({});
  });
});
