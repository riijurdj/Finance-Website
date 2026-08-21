const defaultRecurringItemRepo = require('../repositories/recurringItem.repository');
const defaultDismissedRepo = require('../repositories/dismissedRecurringPattern.repository');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const { detectPatterns, computeMonthlyEquivalent } = require('../analytics/recurringDetector');
const { NotFoundError, ValidationError } = require('../utils/errors');

const SUGGESTION_LOOKBACK_MONTHS = 6;

function patternKeyFor(normalizedMerchant, cadence) {
  return `${normalizedMerchant}|${cadence}`;
}

class RecurringItemService {
  constructor(
    recurringItemRepo = defaultRecurringItemRepo,
    dismissedRepo = defaultDismissedRepo,
    transactionRepo = defaultTransactionRepo
  ) {
    this.recurringItemRepo = recurringItemRepo;
    this.dismissedRepo = dismissedRepo;
    this.transactionRepo = transactionRepo;
  }

  // isSubscription selects which page's suggestions/confirmed list this
  // call is for — a hint-less candidate (no subscription or bill keyword
  // match) is only ever offered on the Recurring side, never Subscriptions,
  // since there's no signal it's a subscription specifically.
  async getSuggestions(userId, isSubscription) {
    const transactions = await this.transactionRepo.findRecentForUser(userId, SUGGESTION_LOOKBACK_MONTHS);
    const candidates = detectPatterns(transactions);

    const [confirmed, dismissed] = await Promise.all([
      this.recurringItemRepo.findActiveForUser(userId),
      this.dismissedRepo.findAllForUser(userId),
    ]);
    const confirmedMerchants = new Set(confirmed.map((c) => c.normalizedMerchant).filter(Boolean));
    const dismissedKeys = new Set(dismissed.map((d) => d.patternKey));

    return candidates
      .filter((c) => (isSubscription ? c.isSubscriptionHint : !c.isSubscriptionHint))
      .filter((c) => !confirmedMerchants.has(c.normalizedMerchant))
      .filter((c) => !dismissedKeys.has(patternKeyFor(c.normalizedMerchant, c.cadence)))
      .map((c) => ({ ...c, patternKey: patternKeyFor(c.normalizedMerchant, c.cadence) }));
  }

  async getConfirmed(userId, isSubscription) {
    return this.recurringItemRepo.findAllForUser(userId, isSubscription);
  }

  async getTotals(userId, isSubscription) {
    const confirmed = await this.recurringItemRepo.findAllForUser(userId, isSubscription);
    const active = confirmed.filter((c) => c.active);
    const monthly = active.reduce((sum, c) => sum + (computeMonthlyEquivalent(c.amount, c.cadence) || 0), 0);
    const nextItem = active
      .filter((c) => c.nextDate)
      .sort((a, b) => new Date(a.nextDate) - new Date(b.nextDate))[0] || null;
    return { monthly, annual: monthly * 12, nextExpected: nextItem };
  }

  async addItem(userId, { name, category, amount, cadence, nextDate, account, isSubscription }) {
    return this.recurringItemRepo.create(userId, {
      name, category: category || null, amount, cadence, nextDate: nextDate || null,
      account: account || null, isSubscription, source: 'manual',
    });
  }

  async updateItem(userId, id, data) {
    const updates = {};
    for (const field of ['name', 'category', 'amount', 'cadence', 'nextDate', 'account', 'active']) {
      if (data[field] !== undefined) updates[field] = data[field];
    }
    const item = await this.recurringItemRepo.updateById(userId, id, updates);
    if (!item) throw new NotFoundError('Recurring item');
    return item;
  }

  async deleteItem(userId, id) {
    const deleted = await this.recurringItemRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Recurring item');
  }

  // Persists a suggestion the user chose to Keep — the suggestion itself was
  // never stored server-side (it's recomputed fresh on every GET), so the
  // client sends back the exact fields it was shown; the server re-derives
  // nothing beyond what's needed to create the confirmed row.
  async keepSuggestion(userId, isSubscription, { normalizedMerchant, patternKey, name, category, amount, cadence, nextDate }) {
    if (!normalizedMerchant || !patternKey) {
      throw new ValidationError('A suggestion needs its pattern identity to be confirmed.', 'patternKey');
    }
    return this.recurringItemRepo.create(userId, {
      name, category: category || null, amount, cadence, nextDate: nextDate || null,
      isSubscription, source: 'detected', normalizedMerchant,
    });
  }

  async ignoreSuggestion(userId, patternKey) {
    if (!patternKey) throw new ValidationError('patternKey is required.', 'patternKey');
    try {
      await this.dismissedRepo.create(userId, { patternKey });
    } catch (err) {
      // Already dismissed (case: a duplicate Ignore click, e.g. a retried
      // request) — idempotent, not an error.
      if (err.code !== 11000) throw err;
    }
  }

  async getDismissedCount(userId) {
    return this.dismissedRepo.countForUser(userId);
  }

  async restoreIgnored(userId) {
    await this.dismissedRepo.deleteAllForUser(userId);
  }
}

const recurringItemService = new RecurringItemService();
module.exports = recurringItemService;
module.exports.RecurringItemService = RecurringItemService;
