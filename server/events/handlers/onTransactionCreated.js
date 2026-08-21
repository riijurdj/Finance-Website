const eventBus = require('../eventBus');
const defaultTransactionRepo = require('../../repositories/transaction.repository');
const defaultBudgetRepo = require('../../repositories/budget.repository');
const defaultUserRepo = require('../../repositories/user.repository');
const defaultEmailService = require('../../services/email.service');
const logger = require('../../utils/logger');
const { BUDGET_ALERT_THRESHOLDS } = require('../../config/constants');

// Exported as a plain function (not just the eventBus.on callback) so it can
// be unit tested directly with injected mocks, matching the DI pattern used
// everywhere else — event handlers are the one place in this codebase that
// aren't classes, so this is the closest equivalent.
async function checkBudgetAlerts(
  { userId, transactionId },
  {
    transactionRepo = defaultTransactionRepo,
    budgetRepo = defaultBudgetRepo,
    userRepo = defaultUserRepo,
    emailService = defaultEmailService,
  } = {}
) {
  try {
    const transaction = await transactionRepo.findById(userId, transactionId);
    if (!transaction || transaction.type !== 'expense') return;

    const date = new Date(transaction.date);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;

    const [budgetDoc, summaryRows] = await Promise.all([
      budgetRepo.findByMonthYear(userId, year, month),
      transactionRepo.getMonthlySummary(userId, year, month),
    ]);
    if (!budgetDoc) return;

    const line = budgetDoc.budgets.find((b) => b.category === transaction.category);
    if (!line || line.limit <= 0) return;

    const spentRow = summaryRows.find((r) => r._id.type === 'expense' && r._id.category === transaction.category);
    const spent = spentRow?.total || 0;
    const pct = (spent / line.limit) * 100;

    const alertsSent = line.alertsSent || [];
    // Highest threshold crossed that hasn't fired yet this month — if a
    // transaction jumps straight from 60% to 95%, send the 90% email only
    // (not both 70 and 90 in one go).
    const thresholdToFire = [...BUDGET_ALERT_THRESHOLDS]
      .sort((a, b) => b - a)
      .find((t) => pct >= t && !alertsSent.includes(t));
    if (!thresholdToFire) return;

    const user = await userRepo.findByPk(userId);
    if (!user) return;

    await emailService.sendBudgetAlertEmail(user, { category: transaction.category, limit: line.limit, spent, pct, threshold: thresholdToFire });
    await budgetRepo.markAlertSent(userId, year, month, transaction.category, thresholdToFire);
  } catch (err) {
    logger.warn('Budget alert check failed', { userId, transactionId, error: err.message });
  }
}

eventBus.on('transaction.created', (payload) => checkBudgetAlerts(payload));

module.exports = checkBudgetAlerts;
