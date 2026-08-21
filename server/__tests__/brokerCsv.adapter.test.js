const { SUPPORTED_FORMATS, detectBrokerFormat, parseHoldingsCsv } = require('../adapters/brokerCsv.adapter');

const ZERODHA_HEADER = 'Instrument,Qty.,Avg. cost,LTP,Invested,Cur. val,P&L,Net chg.,Day chg.';

describe('detectBrokerFormat', () => {
  it('recognizes a Zerodha Console holdings export by its header columns', () => {
    const text = `${ZERODHA_HEADER}\nRELIANCE,10,2500.5,2950.75,25005,29507.5,4502.5,18.02%,0.45%`;
    expect(detectBrokerFormat(text)).toBe(SUPPORTED_FORMATS.ZERODHA_HOLDINGS);
  });

  it('returns null for an unrecognized CSV format', () => {
    const text = 'Symbol,Quantity,Price\nRELIANCE,10,2500.5';
    expect(detectBrokerFormat(text)).toBeNull();
  });
});

describe('parseHoldingsCsv', () => {
  it('parses rows into ticker/name/quantity/avgBuyPrice, appending .NS', () => {
    const text = [
      ZERODHA_HEADER,
      'RELIANCE,10,2500.5,2950.75,25005,29507.5,4502.5,18.02%,0.45%',
      'TCS,5,3200,3450.2,16000,17251,1251,7.82%,-0.12%',
    ].join('\n');

    const rows = parseHoldingsCsv(text, SUPPORTED_FORMATS.ZERODHA_HOLDINGS);

    expect(rows).toEqual([
      { ticker: 'RELIANCE.NS', name: 'RELIANCE', quantity: 10, avgBuyPrice: 2500.5 },
      { ticker: 'TCS.NS', name: 'TCS', quantity: 5, avgBuyPrice: 3200 },
    ]);
  });

  it('handles comma-thousands-separated numeric columns', () => {
    const text = `${ZERODHA_HEADER}\nRELIANCE,"1,000",2500.5,2950.75,2500500,2950750,450250,18.02%,0.45%`;
    const rows = parseHoldingsCsv(text, SUPPORTED_FORMATS.ZERODHA_HOLDINGS);
    expect(rows[0].quantity).toBe(1000);
  });

  it('skips malformed rows (missing instrument, zero/negative qty or price)', () => {
    const text = [
      ZERODHA_HEADER,
      ',10,2500.5,,,,,,',
      'TCS,0,3200,,,,,,',
      'INFY,5,-100,,,,,,',
      'HDFCBANK,3,1500,,,,,,',
    ].join('\n');

    const rows = parseHoldingsCsv(text, SUPPORTED_FORMATS.ZERODHA_HOLDINGS);
    expect(rows).toHaveLength(1);
    expect(rows[0].ticker).toBe('HDFCBANK.NS');
  });

  it('returns an empty array for an unsupported format', () => {
    expect(parseHoldingsCsv('anything', 'groww_holdings')).toEqual([]);
  });

  it('skips a row whose constructed ticker would fail Holding.model.js\'s own TICKER_REGEX validator', () => {
    const text = [
      ZERODHA_HEADER,
      // A comma-containing/overlong instrument name is unrealistic for a real
      // Zerodha export, but guards against ever handing Holding.create() a
      // value its own schema validator would reject.
      `${'X'.repeat(30)},10,100,,,,,,`,
      'RELIANCE,10,2500.5,,,,,,',
    ].join('\n');

    const rows = parseHoldingsCsv(text, SUPPORTED_FORMATS.ZERODHA_HOLDINGS);
    expect(rows).toHaveLength(1);
    expect(rows[0].ticker).toBe('RELIANCE.NS');
  });
});
