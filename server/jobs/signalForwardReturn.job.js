const cron = require('node-cron');
const signalHistoryRepo = require('../repositories/signalHistory.repository');
const stockService = require('../services/stock.service');
const logger = require('../utils/logger');
const { SIGNAL_FORWARD_RETURN_HORIZONS } = require('../config/constants');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Runs once daily: for each of the 3 horizons, finds SignalHistory rows old
// enough that horizon has actually elapsed but whose forward-return field is
// still null, looks up the ticker's CURRENT price, and records the % move
// since generation. Re-runnable/idempotent — a day this doesn't run just
// gets caught up on the next run (the $lte cutoff + null-field query covers
// anything overdue, not just rows exactly N days old).
async function runForwardReturnJob() {
  const now = Date.now();

  for (const { days, field } of SIGNAL_FORWARD_RETURN_HORIZONS) {
    const cutoff = new Date(now - days * MS_PER_DAY);
    // eslint-disable-next-line no-await-in-loop -- horizons processed sequentially, small list
    const pending = await signalHistoryRepo.findPendingForHorizon(cutoff, field);

    for (const row of pending) {
      try {
        // eslint-disable-next-line no-await-in-loop -- one ticker lookup at a time, small list
        const { price } = await stockService.getCurrentPrice(row.ticker);
        const forwardReturn = ((price - row.priceAtGeneration) / row.priceAtGeneration) * 100;
        // eslint-disable-next-line no-await-in-loop
        await signalHistoryRepo.setForwardReturn(row._id, field, forwardReturn);
      } catch (err) {
        logger.warn('Forward-return lookup failed', { ticker: row.ticker, field, error: err.message });
      }
    }
  }
}

function register() {
  // 18:30 IST — after market close (15:30 IST) with a safety buffer.
  cron.schedule('30 18 * * *', () => {
    runForwardReturnJob().catch((err) => logger.error('signalForwardReturn job failed', { error: err.message }));
  }, { timezone: 'Asia/Kolkata' });
}

module.exports = { register, runForwardReturnJob };
