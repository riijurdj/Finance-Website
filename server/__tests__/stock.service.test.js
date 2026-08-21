const { StockService } = require('../services/stock.service');

function makeMocks() {
  const yahoo = {
    getCurrentPrice: jest.fn(),
    getPriceHistory: jest.fn(),
    getFundamentals: jest.fn(),
    searchStocks: jest.fn(),
    getIndexQuote: jest.fn(),
  };
  const alphaVantage = { getCurrentPrice: jest.fn() };
  const cache = { get: jest.fn(), set: jest.fn() };
  const amfi = { fetchAllNAVs: jest.fn() };
  const amfiCache = { findLatest: jest.fn(), replace: jest.fn() };
  return { yahoo, alphaVantage, cache, amfi, amfiCache };
}

describe('StockService.getCurrentPrice', () => {
  it('returns a cached price without calling any adapter', async () => {
    const { yahoo, alphaVantage, cache } = makeMocks();
    cache.get.mockResolvedValue({ price: 100, change: 1, changePercent: 1, currency: 'INR' });

    const service = new StockService(yahoo, alphaVantage, cache);
    const result = await service.getCurrentPrice('RELIANCE.NS');

    expect(result.price).toBe(100);
    expect(yahoo.getCurrentPrice).not.toHaveBeenCalled();
  });

  it('falls back to Alpha Vantage when Yahoo Finance fails, and caches the result', async () => {
    const { yahoo, alphaVantage, cache } = makeMocks();
    cache.get.mockResolvedValue(null);
    yahoo.getCurrentPrice.mockRejectedValue(new Error('Yahoo is down'));
    alphaVantage.getCurrentPrice.mockResolvedValue({ price: 200, change: 2, changePercent: 1, currency: 'INR' });

    const service = new StockService(yahoo, alphaVantage, cache);
    const result = await service.getCurrentPrice('RELIANCE.NS');

    expect(result.price).toBe(200);
    expect(cache.set).toHaveBeenCalledWith('RELIANCE.NS:price', expect.objectContaining({ price: 200 }));
  });
});

describe('StockService.getMarketOverview', () => {
  it('returns null for an index whose lookup failed, without failing the whole request', async () => {
    const { yahoo, alphaVantage, cache } = makeMocks();
    cache.get.mockResolvedValue(null);
    yahoo.getIndexQuote.mockImplementation((symbol) =>
      symbol === '^NSEI' ? Promise.reject(new Error('down')) : Promise.resolve({ value: 100, change: 1 })
    );
    yahoo.getCurrentPrice.mockResolvedValue({ price: 100, change: 1, changePercent: 1, currency: 'INR' });

    const service = new StockService(yahoo, alphaVantage, cache);
    const overview = await service.getMarketOverview();

    expect(overview.nifty50).toBeNull();
    expect(overview.sensex).toEqual({ value: 100, change: 1 });
  });

  it('ranks movers by changePercent into topGainers/topLosers', async () => {
    const { yahoo, alphaVantage, cache } = makeMocks();
    cache.get.mockResolvedValue(null);
    yahoo.getIndexQuote.mockResolvedValue({ value: 100, change: 1 });
    yahoo.getCurrentPrice.mockImplementation((ticker) => {
      const changePercent = { 'RELIANCE.NS': 5, 'TCS.NS': -3 }[ticker] ?? 0;
      return Promise.resolve({ price: 100, change: 1, changePercent, currency: 'INR' });
    });

    const service = new StockService(yahoo, alphaVantage, cache);
    const overview = await service.getMarketOverview();

    expect(overview.topGainers[0].ticker).toBe('RELIANCE.NS');
    expect(overview.topLosers[0].ticker).toBe('TCS.NS');
  });
});

describe('StockService.getMutualFundNAV', () => {
  it('returns a cached NAV map entry without refetching from AMFI', async () => {
    const { yahoo, alphaVantage, cache, amfi, amfiCache } = makeMocks();
    amfiCache.findLatest.mockResolvedValue({ '119551': { schemeName: 'Test Fund', nav: 45.67, date: '01-Aug-2026' } });

    const service = new StockService(yahoo, alphaVantage, cache, amfi, amfiCache);
    const result = await service.getMutualFundNAV('119551');

    expect(result).toEqual({ price: 45.67, change: null, changePercent: null, currency: 'INR', schemeName: 'Test Fund', asOf: '01-Aug-2026' });
    expect(amfi.fetchAllNAVs).not.toHaveBeenCalled();
  });

  it('fetches and caches the full AMFI file on a cache miss', async () => {
    const { yahoo, alphaVantage, cache, amfi, amfiCache } = makeMocks();
    amfiCache.findLatest.mockResolvedValue(null);
    amfi.fetchAllNAVs.mockResolvedValue({ '119551': { schemeName: 'Test Fund', nav: 45.67, date: '01-Aug-2026' } });

    const service = new StockService(yahoo, alphaVantage, cache, amfi, amfiCache);
    const result = await service.getMutualFundNAV('119551');

    expect(result.price).toBe(45.67);
    expect(amfiCache.replace).toHaveBeenCalledWith({ '119551': { schemeName: 'Test Fund', nav: 45.67, date: '01-Aug-2026' } });
  });

  it('throws when the scheme code has no matching NAV entry', async () => {
    const { yahoo, alphaVantage, cache, amfi, amfiCache } = makeMocks();
    amfiCache.findLatest.mockResolvedValue({});

    const service = new StockService(yahoo, alphaVantage, cache, amfi, amfiCache);
    await expect(service.getMutualFundNAV('999999')).rejects.toThrow('No AMFI NAV found for scheme code 999999');
  });
});
