const { WatchlistService } = require('../services/watchlist.service');

function makeMocks() {
  return {
    watchlistRepo: { findByUser: jest.fn(), addStock: jest.fn(), removeStock: jest.fn(), setAlert: jest.fn() },
    stockService: { getCurrentPrice: jest.fn() },
    eventBus: { emit: jest.fn() },
  };
}

function makeService(mocks) {
  return new WatchlistService(mocks.watchlistRepo, mocks.stockService, mocks.eventBus);
}

describe('WatchlistService.getWatchlist', () => {
  it('returns an empty array when the user has no watchlist yet', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue(null);

    const service = makeService(mocks);
    const result = await service.getWatchlist('user1');

    expect(result).toEqual([]);
  });

  it('marks alertTriggered true when price crosses the above threshold', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({
      stocks: [{ ticker: 'RELIANCE.NS', alertAbove: 3000, alertBelow: null }],
    });
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3100, changePercent: 1.2 });

    const service = makeService(mocks);
    const [stock] = await service.getWatchlist('user1');

    expect(stock.alertTriggered).toBe(true);
    expect(stock.currentPrice).toBe(3100);
  });

  it('marks alertTriggered true when price crosses the below threshold', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({
      stocks: [{ ticker: 'RELIANCE.NS', alertAbove: null, alertBelow: 2500 }],
    });
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 2400, changePercent: -3.5 });

    const service = makeService(mocks);
    const [stock] = await service.getWatchlist('user1');

    expect(stock.alertTriggered).toBe(true);
  });

  it('marks alertTriggered false when price is within both thresholds', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({
      stocks: [{ ticker: 'RELIANCE.NS', alertAbove: 3000, alertBelow: 2500 }],
    });
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 2800, changePercent: 0.5 });

    const service = makeService(mocks);
    const [stock] = await service.getWatchlist('user1');

    expect(stock.alertTriggered).toBe(false);
  });

  it('does not fail the whole list when one price lookup fails', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findByUser.mockResolvedValue({
      stocks: [{ ticker: 'BAD.NS', alertAbove: null, alertBelow: null }, { ticker: 'GOOD.NS', alertAbove: null, alertBelow: null }],
    });
    mocks.stockService.getCurrentPrice.mockImplementation((ticker) =>
      ticker === 'BAD.NS' ? Promise.reject(new Error('no quote')) : Promise.resolve({ price: 100, changePercent: 0 })
    );

    const service = makeService(mocks);
    const result = await service.getWatchlist('user1');

    expect(result).toHaveLength(2);
    expect(result.find((s) => s.ticker === 'BAD.NS').currentPrice).toBeNull();
    expect(result.find((s) => s.ticker === 'GOOD.NS').currentPrice).toBe(100);
  });
});

describe('WatchlistService.addStock', () => {
  it('emits watchlist.stockAdded after a successful add', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.addStock.mockResolvedValue({ stocks: [{ ticker: 'RELIANCE.NS' }] });

    const service = makeService(mocks);
    await service.addStock('user1', { ticker: 'RELIANCE.NS', name: 'Reliance', exchange: 'NSE' });

    expect(mocks.eventBus.emit).toHaveBeenCalledWith('watchlist.stockAdded', { userId: 'user1', ticker: 'RELIANCE.NS' });
  });
});
