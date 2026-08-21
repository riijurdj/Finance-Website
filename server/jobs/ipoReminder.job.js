const cron = require('node-cron');
const defaultIpoWatchRepo = require('../repositories/ipoWatch.repository');
const defaultUserRepo = require('../repositories/user.repository');
const defaultEmailService = require('../services/email.service');
const logger = require('../utils/logger');
const { IPO_REMINDER_LEAD_DAYS } = require('../config/constants');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Sprint 6 — IPO Tracker reminders. One reminder per tracked IPO, sent once
// (IPO_REMINDER_LEAD_DAYS, 3 days by default — see constants.js) before its
// expectedDate; dedupe via IPOWatch.reminderSentAt, same pattern as
// Watchlist.alertSentAt. Best-effort per item: one lookup/email failure
// must never block the rest of the run. Dependencies are injectable
// (mirrors gmailAutoSync.job.js's DI pattern) so tests mock via parameters,
// never `jest.mock()`.
async function runIpoReminderJob(
  ipoWatchRepo = defaultIpoWatchRepo,
  userRepo = defaultUserRepo,
  emailService = defaultEmailService
) {
  const cutoff = new Date(Date.now() + IPO_REMINDER_LEAD_DAYS * MS_PER_DAY);
  const pending = await ipoWatchRepo.findAllWithPendingReminders(cutoff);

  for (const ipo of pending) {
    try {
      // eslint-disable-next-line no-await-in-loop -- one tracked IPO at a time, small list
      await remindOne(ipo, ipoWatchRepo, userRepo, emailService);
    } catch (err) {
      logger.warn('IPO reminder failed', { ipoId: String(ipo._id), userId: String(ipo.userId), error: err.message });
    }
  }
}

async function remindOne(ipo, ipoWatchRepo, userRepo, emailService) {
  const user = await userRepo.findByPk(ipo.userId);
  if (!user) return;

  const sent = await emailService.sendIpoReminderEmail(user, {
    name: ipo.name, symbol: ipo.symbol, expectedDate: ipo.expectedDate, priceRange: ipo.priceRange,
  });
  // Same reasoning as stockAlert.job.js: only consume the one-shot reminder
  // on a confirmed send, so a permanent delivery failure doesn't silently
  // and irrecoverably swallow it.
  if (sent) await ipoWatchRepo.markReminderSent(ipo._id);
}

function register() {
  // 07:00 IST daily — after the Gmail auto-sync (06:00), before the workday.
  cron.schedule('0 7 * * *', () => {
    runIpoReminderJob().catch((err) => logger.error('ipoReminder job failed', { error: err.message }));
  }, { timezone: 'Asia/Kolkata' });
}

module.exports = { register, runIpoReminderJob };
