const { runStockAlertJob } = require('../jobs/stockAlert.job');

function makeMocks() {
  return {
    watchlistRepo: { findAllWithPendingAlerts: jest.fn(), markAlertSent: jest.fn().mockResolvedValue(undefined) },
    userRepo: { findByPk: jest.fn() },
    stockService: { getCurrentPrice: jest.fn() },
    emailService: { sendStockAlertEmail: jest.fn().mockResolvedValue(true) },
  };
}

const USER = { _id: 'u1', name: 'Riiju', email: 'riiju@example.com' };

describe('runStockAlertJob', () => {
  it('does nothing when no watchlists have a pending alert', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([]);

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.emailService.sendStockAlertEmail).not.toHaveBeenCalled();
  });

  it('sends an email and marks the alert sent when price crosses alertAbove', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'u1', stocks: [{ ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 2900, alertBelow: null, alertSentAt: null }] },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3000 });

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalledWith(USER, {
      ticker: 'RELIANCE.NS', stockName: 'Reliance', currentPrice: 3000, direction: 'above', threshold: 2900,
    });
    expect(mocks.watchlistRepo.markAlertSent).toHaveBeenCalledWith('u1', 'RELIANCE.NS');
  });

  it('sends an email when price crosses alertBelow', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'u1', stocks: [{ ticker: 'TCS.NS', name: 'TCS', alertAbove: null, alertBelow: 3500, alertSentAt: null }] },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3400 });

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalledWith(USER, {
      ticker: 'TCS.NS', stockName: 'TCS', currentPrice: 3400, direction: 'below', threshold: 3500,
    });
  });

  it('does not send when the price has not actually crossed either threshold', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'u1', stocks: [{ ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 3200, alertBelow: 2800, alertSentAt: null }] },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3000 }); // between the two thresholds

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.emailService.sendStockAlertEmail).not.toHaveBeenCalled();
    expect(mocks.watchlistRepo.markAlertSent).not.toHaveBeenCalled();
  });

  it('skips a stock whose alertSentAt is already set (defensive — repo query already filters these)', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'u1', stocks: [{ ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 2900, alertBelow: null, alertSentAt: new Date() }] },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.stockService.getCurrentPrice).not.toHaveBeenCalled();
    expect(mocks.emailService.sendStockAlertEmail).not.toHaveBeenCalled();
  });

  it('is best-effort — one ticker\'s price lookup failure does not block the rest', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      {
        userId: 'u1',
        stocks: [
          { ticker: 'BADTICKER.NS', name: 'Bad', alertAbove: 100, alertBelow: null, alertSentAt: null },
          { ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 2900, alertBelow: null, alertSentAt: null },
        ],
      },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);
    mocks.stockService.getCurrentPrice
      .mockRejectedValueOnce(new Error('ticker not found'))
      .mockResolvedValueOnce({ price: 3000 });

    await expect(
      runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService)
    ).resolves.toBeUndefined();
    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalledTimes(1);
    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalledWith(USER, expect.objectContaining({ ticker: 'RELIANCE.NS' }));
  });

  it('does NOT mark the alert sent when the email fails to actually send (e.g. Resend rejects the recipient) — must retry next run', async () => {
    const mocks = makeMocks();
    mocks.emailService.sendStockAlertEmail.mockResolvedValue(false); // adapter-level failure, degrades gracefully to false
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'u1', stocks: [{ ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 2900, alertBelow: null, alertSentAt: null }] },
    ]);
    mocks.userRepo.findByPk.mockResolvedValue(USER);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3000 });

    await runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService);

    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalled();
    expect(mocks.watchlistRepo.markAlertSent).not.toHaveBeenCalled();
  });

  it('is best-effort — one user lookup failure does not block other users', async () => {
    const mocks = makeMocks();
    mocks.watchlistRepo.findAllWithPendingAlerts.mockResolvedValue([
      { userId: 'missing-user', stocks: [{ ticker: 'RELIANCE.NS', name: 'Reliance', alertAbove: 2900, alertBelow: null, alertSentAt: null }] },
      { userId: 'u1', stocks: [{ ticker: 'TCS.NS', name: 'TCS', alertAbove: 3000, alertBelow: null, alertSentAt: null }] },
    ]);
    mocks.userRepo.findByPk
      .mockRejectedValueOnce(new Error('db error'))
      .mockResolvedValueOnce(USER);
    mocks.stockService.getCurrentPrice.mockResolvedValue({ price: 3500 });

    await expect(
      runStockAlertJob(mocks.watchlistRepo, mocks.userRepo, mocks.stockService, mocks.emailService)
    ).resolves.toBeUndefined();
    expect(mocks.emailService.sendStockAlertEmail).toHaveBeenCalledTimes(1);
  });
});
