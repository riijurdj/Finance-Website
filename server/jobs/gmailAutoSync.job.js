const cron = require('node-cron');
const defaultGmailConnectionRepo = require('../repositories/gmailConnection.repository');
const defaultInboxService = require('../services/inbox.service');
const logger = require('../utils/logger');

// Sprint 4 improvement plan — replaces manual-trigger-only Gmail sync with a
// daily automatic pass. Reuses inbox.service.js's existing syncGmail(userId)
// verbatim (same dedup/categorization pipeline as the manual "Sync now"
// button) — this job is only the iteration-over-every-connected-user layer
// on top. Best-effort per user: one user's expired/revoked token or a
// transient Gmail API failure must never block the rest of the run.
// Dependencies are injectable (mirrors every service's constructor-DI
// pattern) so tests mock via parameters, never `jest.mock()`.
async function runGmailAutoSyncJob(gmailConnectionRepo = defaultGmailConnectionRepo, inboxService = defaultInboxService) {
  const connections = await gmailConnectionRepo.findAllConnected();

  for (const connection of connections) {
    try {
      // eslint-disable-next-line no-await-in-loop -- one user's mailbox at a time, small list
      const counts = await inboxService.syncGmail(connection.userId);
      logger.info('Gmail auto-sync completed for user', { userId: String(connection.userId), ...counts });
    } catch (err) {
      logger.warn('Gmail auto-sync failed for user, continuing with the rest', {
        userId: String(connection.userId), error: err.message,
      });
    }
  }
}

function register() {
  // 06:00 IST — well before the workday, so the Financial Inbox has fresh
  // candidates waiting by the time the user checks it.
  cron.schedule('0 6 * * *', () => {
    runGmailAutoSyncJob().catch((err) => logger.error('gmailAutoSync job failed', { error: err.message }));
  }, { timezone: 'Asia/Kolkata' });
}

module.exports = { register, runGmailAutoSyncJob };
