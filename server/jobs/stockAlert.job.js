const cron = require('node-cron');
const defaultWatchlistRepo = require('../repositories/watchlist.repository');
const defaultUserRepo = require('../repositories/user.repository');
const defaultStockService = require('../services/stock.service');
const defaultEmailService = require('../services/email.service');
const logger = require('../utils/logger');

// Sprint 6 — the missing half of Sprint 9's watchlist price-alert feature.
// Watchlist.service.js's alertTriggered flag has always been computed
// on-demand (only when the Watchlist page happens to be open), and nothing
// ever emailed the user — this job is the actual notification path,
// reusing the SAME threshold logic and email.service.js's Sprint 13
// Resend infrastructure (unchanged). Best-effort per stock: one ticker's
// price lookup or email failure must never block the rest of the pass.
// Dependencies are injectable (mirrors gmailAutoSync.job.js's DI pattern)
// so tests mock via parameters, never `jest.mock()`.
async function runStockAlertJob(
  watchlistRepo = defaultWatchlistRepo,
  userRepo = defaultUserRepo,
  stockService = defaultStockService,
  emailService = defaultEmailService
) {
  const watchlists = await watchlistRepo.findAllWithPendingAlerts();

  for (const watchlist of watchlists) {
    // eslint-disable-next-line no-await-in-loop -- one user's watchlist at a time, small list
    await checkWatchlistForUser(watchlist, userRepo, stockService, watchlistRepo, emailService);
  }
}

async function checkWatchlistForUser(watchlist, userRepo, stockService, watchlistRepo, emailService) {
  const pending = watchlist.stocks.filter(
    (s) => s.alertSentAt == null && (s.alertAbove != null || s.alertBelow != null)
  );
  if (pending.length === 0) return;

  let user;
  try {
    user = await userRepo.findByPk(watchlist.userId);
  } catch (err) {
    logger.warn('Stock alert job: user lookup failed', { userId: String(watchlist.userId), error: err.message });
    return;
  }
  if (!user) return;

  for (const stock of pending) {
    try {
      // eslint-disable-next-line no-await-in-loop -- one ticker lookup at a time, small list
      await checkAndNotifyOneStock(stock, user, stockService, watchlistRepo, emailService);
    } catch (err) {
      logger.warn('Stock alert check failed', { userId: String(watchlist.userId), ticker: stock.ticker, error: err.message });
    }
  }
}

async function checkAndNotifyOneStock(stock, user, stockService, watchlistRepo, emailService) {
  const { price } = await stockService.getCurrentPrice(stock.ticker);
  const direction = resolveDirection(stock, price);
  if (!direction) return;

  const threshold = direction === 'above' ? stock.alertAbove : stock.alertBelow;
  const sent = await emailService.sendStockAlertEmail(user, {
    ticker: stock.ticker, stockName: stock.name, currentPrice: price, direction, threshold,
  });
  // Only consume the one-shot alert on a CONFIRMED send — a permanent
  // delivery failure (e.g. Resend sandbox rejecting the recipient) must not
  // silently and irrecoverably swallow the alert with the user never
  // finding out. A transient failure gets picked up again next run since
  // alertSentAt stays null.
  if (sent) await watchlistRepo.markAlertSent(user._id, stock.ticker);
}

function resolveDirection(stock, price) {
  if (stock.alertAbove != null && price >= stock.alertAbove) return 'above';
  if (stock.alertBelow != null && price <= stock.alertBelow) return 'below';
  return null;
}

function register() {
  // Every 30 min, weekdays, 09:00-16:00 IST — a small buffer around the
  // 09:15-15:30 IST market hours (CLAUDE.md's global rule) rather than
  // minute-precise alignment, matching this codebase's other cron jobs'
  // coarse-grained scheduling (daily, not minute-exact).
  cron.schedule('*/30 9-16 * * 1-5', () => {
    runStockAlertJob().catch((err) => logger.error('stockAlert job failed', { error: err.message }));
  }, { timezone: 'Asia/Kolkata' });
}

module.exports = { register, runStockAlertJob };
