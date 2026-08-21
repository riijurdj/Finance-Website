const bcrypt = require('bcryptjs');
const defaultUserRepo = require('../repositories/user.repository');
const defaultHoldingRepo = require('../repositories/holding.repository');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultBudgetRepo = require('../repositories/budget.repository');
const defaultWatchlistRepo = require('../repositories/watchlist.repository');
const defaultAccountRepo = require('../repositories/account.repository');
const defaultLiabilityRepo = require('../repositories/liability.repository');
const defaultGoalRepo = require('../repositories/goal.repository');
const defaultGmailConnectionRepo = require('../repositories/gmailConnection.repository');
const defaultCandidateRepo = require('../repositories/transactionCandidate.repository');
const defaultSnapshotRepo = require('../repositories/netWorthSnapshot.repository');
const defaultAuditLogRepo = require('../repositories/auditLog.repository');
const defaultTagRepo = require('../repositories/tag.repository');
const defaultRuleRepo = require('../repositories/rule.repository');
const defaultDocumentRepo = require('../repositories/document.repository');
const defaultDocumentService = require('./document.service');
const defaultRecurringItemRepo = require('../repositories/recurringItem.repository');
const defaultDismissedRepo = require('../repositories/dismissedRecurringPattern.repository');
const defaultCategoryRepo = require('../repositories/category.repository');
const defaultIpoWatchRepo = require('../repositories/ipoWatch.repository');
const defaultEventBus = require('../events/eventBus');
const { AuthError, ValidationError } = require('../utils/errors');
const { BCRYPT_SALT_ROUNDS } = require('../config/constants');
const { toSafeUser } = require('../utils/toSafeUser');

class SettingsService {
  constructor(
    userRepo = defaultUserRepo,
    holdingRepo = defaultHoldingRepo,
    transactionRepo = defaultTransactionRepo,
    budgetRepo = defaultBudgetRepo,
    watchlistRepo = defaultWatchlistRepo,
    eventBus = defaultEventBus,
    accountRepo = defaultAccountRepo,
    liabilityRepo = defaultLiabilityRepo,
    goalRepo = defaultGoalRepo,
    gmailConnectionRepo = defaultGmailConnectionRepo,
    candidateRepo = defaultCandidateRepo,
    snapshotRepo = defaultSnapshotRepo,
    auditLogRepo = defaultAuditLogRepo,
    tagRepo = defaultTagRepo,
    ruleRepo = defaultRuleRepo,
    documentRepo = defaultDocumentRepo,
    documentService = defaultDocumentService,
    recurringItemRepo = defaultRecurringItemRepo,
    dismissedRepo = defaultDismissedRepo,
    categoryRepo = defaultCategoryRepo,
    ipoWatchRepo = defaultIpoWatchRepo
  ) {
    this.userRepo = userRepo;
    this.holdingRepo = holdingRepo;
    this.transactionRepo = transactionRepo;
    this.budgetRepo = budgetRepo;
    this.watchlistRepo = watchlistRepo;
    this.eventBus = eventBus;
    this.accountRepo = accountRepo;
    this.liabilityRepo = liabilityRepo;
    this.goalRepo = goalRepo;
    this.gmailConnectionRepo = gmailConnectionRepo;
    this.candidateRepo = candidateRepo;
    this.snapshotRepo = snapshotRepo;
    this.auditLogRepo = auditLogRepo;
    this.tagRepo = tagRepo;
    this.ruleRepo = ruleRepo;
    this.documentRepo = documentRepo;
    this.documentService = documentService;
    this.recurringItemRepo = recurringItemRepo;
    this.dismissedRepo = dismissedRepo;
    this.categoryRepo = categoryRepo;
    this.ipoWatchRepo = ipoWatchRepo;
  }

  async updateProfile(userId, { name, riskAppetite, selectedPeriod, aiProvider, aiAutoConfirm }) {
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (riskAppetite !== undefined) updates.riskAppetite = riskAppetite;
    if (selectedPeriod !== undefined) updates.selectedPeriod = selectedPeriod;
    if (aiProvider !== undefined) updates.aiProvider = aiProvider;
    if (aiAutoConfirm !== undefined) updates.aiAutoConfirm = aiAutoConfirm;

    const user = await this.userRepo.updateProfile(userId, updates);
    return toSafeUser(user);
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await this.userRepo.findByPk(userId);
    if (!user.passwordHash) {
      throw new AuthError('This account uses Google Sign-In and has no password to change.');
    }

    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) throw new AuthError('Current password is incorrect');

    const newHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    await this.userRepo.updatePasswordHash(userId, newHash);
    // Changing the password invalidates the current session too — force a
    // fresh login everywhere, the same security posture as a password reset.
    await this.userRepo.invalidateRefreshToken(userId);
  }

  async logoutEverywhere(userId) {
    await this.userRepo.invalidateRefreshToken(userId);
  }

  async exportData(userId) {
    const [user, holdings, transactions, budgets, watchlist, accounts, liabilities, goals, tags, rules, documents, recurringItems, categories, ipoWatches] =
      await Promise.all([
        this.userRepo.findByPk(userId),
        this.holdingRepo.findAllForUser(userId),
        this.transactionRepo.findAllForUser(userId),
        this.budgetRepo.findAllForUser(userId),
        this.watchlistRepo.findByUser(userId),
        this.accountRepo.findAllForUser(userId),
        this.liabilityRepo.findAllForUser(userId),
        this.goalRepo.findAllForUser(userId),
        this.tagRepo.findAllForUser(userId),
        this.ruleRepo.findAllForUser(userId),
        // Metadata only — original file bytes never leave GridFS through
        // this endpoint (same "never return original file bytes through the
        // state endpoint" posture as every other export field here).
        this.documentRepo.findAllForUser(userId, 0),
        this.recurringItemRepo.findAllForUserUnfiltered(userId),
        this.categoryRepo.findAllForUser(userId),
        this.ipoWatchRepo.findAllForUser(userId),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      profile: toSafeUser(user),
      holdings,
      transactions,
      budgets,
      watchlist: watchlist?.stocks || [],
      accounts,
      liabilities,
      goals,
      tags,
      rules,
      documents: documents.map(({ gridFsFileId, ...meta }) => meta),
      recurring: recurringItems.filter((r) => !r.isSubscription),
      subscriptions: recurringItems.filter((r) => r.isSubscription),
      // Custom categories only — built-in EXPENSE_CATEGORIES is static app
      // config, not user data.
      categories,
      ipoWatches,
    };
  }

  // Shared by deleteAccount (which also removes the User doc afterward) and
  // wipeData (Sprint 4 — "wipe my data, keep my account", which stops here).
  // Kept as one list so a future sprint's new repo only needs adding once.
  async #cascadeDeleteAllData(userId) {
    await Promise.all([
      this.holdingRepo.deleteAllForUser(userId),
      this.transactionRepo.deleteAllForUser(userId),
      this.budgetRepo.deleteAllForUser(userId),
      this.watchlistRepo.deleteForUser(userId),
      this.accountRepo.deleteAllForUser(userId),
      this.liabilityRepo.deleteAllForUser(userId),
      this.goalRepo.deleteAllForUser(userId),
      this.gmailConnectionRepo.deleteForUser(userId),
      this.candidateRepo.deleteAllForUser(userId),
      this.snapshotRepo.deleteAllForUser(userId),
      this.auditLogRepo.deleteAllForUser(userId),
      this.tagRepo.deleteAllForUser(userId),
      this.ruleRepo.deleteAllForUser(userId),
      // Goes through documentService (not documentRepo directly) — deleting
      // the metadata rows alone would orphan every GridFS blob.
      this.documentService.deleteAllForUser(userId),
      this.recurringItemRepo.deleteAllForUser(userId),
      this.dismissedRepo.deleteAllForUser(userId),
      this.categoryRepo.deleteAllForUser(userId),
      this.ipoWatchRepo.deleteAllForUser(userId),
    ]);
  }

  async #verifyPassword(userId, password, invalidMessage) {
    const user = await this.userRepo.findByPk(userId);
    if (user.passwordHash) {
      if (!password) throw new ValidationError(invalidMessage, 'password');
      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) throw new AuthError('Incorrect password');
    }
  }

  async deleteAccount(userId, password) {
    await this.#verifyPassword(userId, password, 'Password is required to delete your account');
    await this.#cascadeDeleteAllData(userId);
    await this.userRepo.deleteAccount(userId);
    this.eventBus.emit('user.deleted', { userId });
  }

  // Wipes every piece of financial/app data but leaves the User document
  // (and therefore the login session) intact — a lighter alternative to
  // full account deletion for a user who wants a clean slate.
  async wipeData(userId, password) {
    await this.#verifyPassword(userId, password, 'Password is required to wipe your data');
    await this.#cascadeDeleteAllData(userId);
    this.eventBus.emit('user.dataWiped', { userId });
  }
}

const settingsService = new SettingsService();
module.exports = settingsService;
module.exports.SettingsService = SettingsService;
