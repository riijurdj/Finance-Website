const logger = require('../utils/logger');
const signalForwardReturnJob = require('./signalForwardReturn.job');
const gmailAutoSyncJob = require('./gmailAutoSync.job');
const stockAlertJob = require('./stockAlert.job');
const ipoReminderJob = require('./ipoReminder.job');

function startScheduler() {
  signalForwardReturnJob.register();
  gmailAutoSyncJob.register();
  stockAlertJob.register();
  ipoReminderJob.register();
  logger.info('Job scheduler started (4 jobs registered: signalForwardReturn, gmailAutoSync, stockAlert, ipoReminder)');
}

module.exports = { startScheduler };
