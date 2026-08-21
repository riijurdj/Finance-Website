const { PortfolioService } = require('../services/portfolio.service');

function makeMocks() {
  const holdingRepo = {
    findAllForUser: jest.fn(),
    create: jest.fn(),
    updateById: jest.fn(),
    deleteById: jest.fn(),
  };
  const eventBus = { emit: jest.fn() };
  const stockService = { getCurrentPrice: jest.fn(), getMutualFundNAV: jest.fn(), getPriceHistory: jest.fn() };
  return { holdingRepo, eventBus, stockService };
}

describe('PortfolioService.addHolding', () => {
  it('creates a holding with an initial buy transaction and emits an event', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.create.mockResolvedValue({ _id: 'h1', ticker: 'RELIANCE.NS' });

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    await service.addHolding('user1', {
      ticker: 'reliance.ns', exchange: 'NSE', name: 'Reliance', quantity: 10, avgBuyPrice: 2500,
    });

    expect(holdingRepo.create).toHaveBeenCalledWith(
      'user1',
      expect.objectContaining({
        ticker: 'reliance.ns',
        quantity: 10,
        avgBuyPrice: 2500,
        transactions: [expect.objectContaining({ type: 'buy', qty: 10, price: 2500 })],
      })
    );
    expect(eventBus.emit).toHaveBeenCalledWith('holding.created', { userId: 'user1', holdingId: 'h1' });
  });
});

describe('PortfolioService.updateHolding', () => {
  it('only forwards fields that were actually provided', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.updateById.mockResolvedValue({ _id: 'h1', quantity: 20 });

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    await service.updateHolding('user1', 'h1', { quantity: 20 });

    expect(holdingRepo.updateById).toHaveBeenCalledWith('user1', 'h1', { quantity: 20 });
  });

  it('throws NotFoundError when the holding does not exist or is not owned by this user', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.updateById.mockResolvedValue(null);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    await expect(service.updateHolding('user1', 'h1', { quantity: 5 })).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: 'Holding not found',
    });
  });
});

describe('PortfolioService.deleteHolding', () => {
  it('throws NotFoundError when nothing was deleted', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.deleteById.mockResolvedValue(false);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    await expect(service.deleteHolding('user1', 'h1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('PortfolioService.getHoldings', () => {
  it('injects live current price, currentValue, and per-holding P&L', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'RELIANCE.NS', quantity: 10, avgBuyPrice: 100 },
    ]);
    stockService.getCurrentPrice.mockResolvedValue({ price: 150, change: 5, changePercent: 3.4, currency: 'INR' });

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const [holding] = await service.getHoldings('user1');

    expect(holding.currentPrice).toBe(150);
    expect(holding.currentValue).toBe(1500);
    expect(holding.pnl).toBe(500);
    expect(holding.pnlPct).toBe(50);
  });

  it('falls back to avgBuyPrice for a holding whose price lookup fails', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'DELISTED.NS', quantity: 10, avgBuyPrice: 100 },
    ]);
    stockService.getCurrentPrice.mockRejectedValue(new Error('No quote returned'));

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const [holding] = await service.getHoldings('user1');

    expect(holding.currentPrice).toBe(100);
    expect(holding.pnl).toBe(0);
  });
});

describe('PortfolioService.getSummary', () => {
  it('computes invested/current/pnl from live prices across all holdings', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'A', quantity: 10, avgBuyPrice: 100 },
      { ticker: 'B', quantity: 5, avgBuyPrice: 200 },
    ]);
    stockService.getCurrentPrice
      .mockResolvedValueOnce({ price: 120 }) // A: invested 1000, current 1200
      .mockResolvedValueOnce({ price: 200 }); // B: invested 1000, current 1000

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const summary = await service.getSummary('user1');

    expect(summary).toEqual({ invested: 2000, currentValue: 2200, pnl: 200, pnlPct: 10, holdingsCount: 2 });
  });

  it('returns zeroed summary for a user with no holdings (no division by zero)', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([]);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const summary = await service.getSummary('user1');

    expect(summary).toEqual({ invested: 0, currentValue: 0, pnl: 0, pnlPct: 0, holdingsCount: 0 });
  });

  it('prices a mutual_fund holding via getMutualFundNAV, not the equity price lookup', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: '119551', assetClass: 'mutual_fund', quantity: 100, avgBuyPrice: 40 },
    ]);
    stockService.getMutualFundNAV.mockResolvedValue({ price: 45.67, change: null, changePercent: null, currency: 'INR' });

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const [holding] = await service.getHoldings('user1');

    expect(stockService.getMutualFundNAV).toHaveBeenCalledWith('119551');
    expect(stockService.getCurrentPrice).not.toHaveBeenCalled();
    expect(holding.currentPrice).toBe(45.67);
    expect(holding.currentValue).toBe(4567);
  });
});

describe('PortfolioService.getPortfolioHealth', () => {
  it('returns overall: null with a helpful message for a user with no holdings', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([]);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.getPortfolioHealth('user1');

    expect(result.overall).toBeNull();
    expect(result.message).toBeTruthy();
  });

  it('combines concentration, benchmark alpha, and dispersion into a real score', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'RELIANCE.NS', sector: 'Energy', assetClass: 'equity', quantity: 10, avgBuyPrice: 100, createdAt: new Date('2020-01-01') },
    ]);
    stockService.getCurrentPrice.mockResolvedValue({ price: 110 }); // pnlPct 10%
    stockService.getPriceHistory.mockResolvedValue([{ close: 20000 }, { close: 21000 }]); // benchmark +5%

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.getPortfolioHealth('user1');

    // diversification: 100% in one sector -> 0; performance: alpha=5 (ceiling) -> 100; risk: dispersion=0 -> 100
    expect(result.subScores).toEqual({ diversification: 0, performance: 100, risk: 100 });
    expect(result.overall).toBe(60); // (0*40 + 100*30 + 100*30) / 100
  });

  it('degrades gracefully (null alpha) when the benchmark index lookup fails, without throwing', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'RELIANCE.NS', sector: 'Energy', assetClass: 'equity', quantity: 10, avgBuyPrice: 100, createdAt: new Date() },
    ]);
    stockService.getCurrentPrice.mockResolvedValue({ price: 110 });
    stockService.getPriceHistory.mockRejectedValue(new Error('Yahoo is down'));

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.getPortfolioHealth('user1');

    expect(result.subScores.performance).toBeNull();
  });
});

describe('PortfolioService.getBenchmarkComparison', () => {
  it('returns nulls with a helpful message for a user with no holdings', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([]);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.getBenchmarkComparison('user1');

    expect(result).toMatchObject({ portfolioReturnPct: null, benchmarkReturnPct: null, alpha: null });
  });

  it('computes alpha as portfolio return minus benchmark return', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([
      { ticker: 'RELIANCE.NS', assetClass: 'equity', quantity: 10, avgBuyPrice: 100, createdAt: new Date('2020-01-01') },
    ]);
    stockService.getCurrentPrice.mockResolvedValue({ price: 110 });
    stockService.getPriceHistory.mockResolvedValue([{ close: 20000 }, { close: 21000 }]);

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.getBenchmarkComparison('user1');

    expect(result.portfolioReturnPct).toBe(10);
    expect(result.benchmarkReturnPct).toBe(5);
    expect(result.alpha).toBe(5);
  });
});

describe('PortfolioService.importFromCsv', () => {
  const ZERODHA_CSV = [
    'Instrument,Qty.,Avg. cost,LTP,Invested,Cur. val,P&L,Net chg.,Day chg.',
    'RELIANCE,10,2500.5,2950.75,25005,29507.5,4502.5,18.02%,0.45%',
    'TCS,5,3200,3450.2,16000,17251,1251,7.82%,-0.12%',
  ].join('\n');

  it('throws ValidationError for an unrecognized CSV format, without touching the DB', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    const service = new PortfolioService(holdingRepo, eventBus, stockService);

    await expect(service.importFromCsv('user1', 'not,a,zerodha,export')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(holdingRepo.create).not.toHaveBeenCalled();
  });

  it('imports new tickers and SKIPS a ticker that already exists — never silently merges quantities', async () => {
    const { holdingRepo, eventBus, stockService } = makeMocks();
    holdingRepo.findAllForUser.mockResolvedValue([{ ticker: 'TCS.NS', quantity: 3, avgBuyPrice: 3000 }]);
    holdingRepo.create.mockImplementation((userId, data) => Promise.resolve({ _id: 'new1', ...data }));

    const service = new PortfolioService(holdingRepo, eventBus, stockService);
    const result = await service.importFromCsv('user1', ZERODHA_CSV);

    expect(result.imported).toHaveLength(1);
    expect(result.imported[0].ticker).toBe('RELIANCE.NS');
    expect(result.skipped).toEqual([{ ticker: 'TCS.NS', reason: 'already in your portfolio' }]);
    expect(holdingRepo.create).toHaveBeenCalledTimes(1);
    // The existing TCS.NS holding's quantity/avgBuyPrice must never be touched by an import.
    expect(holdingRepo.updateById).not.toHaveBeenCalled();
  });
});
