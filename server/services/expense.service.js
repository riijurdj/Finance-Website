const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultBudgetRepo = require('../repositories/budget.repository');
const defaultRuleRepo = require('../repositories/rule.repository');
const defaultEventBus = require('../events/eventBus');
const defaultCsvAdapter = require('../adapters/csvStatement.adapter');
const defaultFeatureFlagService = require('./featureFlag.service');
const { getCategorizationStrategy } = require('../strategies/categorization');
const { NotFoundError, ValidationError, ServiceUnavailableError } = require('../utils/errors');
const { MONGO_DUPLICATE_KEY_ERROR_CODE, EXPENSE_CATEGORIES, FEATURE_FLAG_KEYS } = require('../config/constants');

const CSV_PREVIEW_SAMPLE_SIZE = 3;

const TOP_CATEGORIES_LIMIT = 5;

function monthBounds(offsetMonths = 0) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

// Exact-match dedup guard, applied on every creation path (not just Financial
// Inbox imports, which use dedup.service.js's separate fuzzy Jaccard-based
// near-match check for import candidates — a different purpose, untouched
// here). Transaction has no `merchant`/`account` fields, so this adapts to
// `description` and includes `type` instead — otherwise an expense and an
// income on the same day for the same amount/description would collide.
function buildFingerprint({ date, description, amount, type }) {
  const isoDate = new Date(date).toISOString().slice(0, 10);
  const desc = (description || '').trim().toLowerCase();
  return `${isoDate}|${type}|${desc}|${Number(amount).toFixed(2)}`;
}

// Case-insensitive substring match of a rule's whenText against the
// transaction description — the first enabled rule to match wins. Exported
// for direct unit testing without mocking the service, matching this
// codebase's established pure-function-export pattern (see signal.service.js,
// goal.service.js).
function findMatchingRule(rules, description) {
  if (!description) return null;
  const desc = description.trim().toLowerCase();
  return rules.find((r) => desc.includes(r.whenText.trim().toLowerCase())) || null;
}

class ExpenseService {
  constructor(
    transactionRepo = defaultTransactionRepo,
    budgetRepo = defaultBudgetRepo,
    categorizer = getCategorizationStrategy(),
    eventBus = defaultEventBus,
    ruleRepo = defaultRuleRepo,
    csvAdapter = defaultCsvAdapter,
    featureFlagService = defaultFeatureFlagService
  ) {
    this.transactionRepo = transactionRepo;
    this.budgetRepo = budgetRepo;
    this.categorizer = categorizer;
    this.eventBus = eventBus;
    this.ruleRepo = ruleRepo;
    this.csvAdapter = csvAdapter;
    this.featureFlagService = featureFlagService;
  }

  // New, unproven parsing path — defaults CLOSED (fail closed / gradual
  // rollout), the opposite posture from action.service.js's AI Actions kill
  // switch, which defaults OPEN since it's gating an already-shipped feature.
  async #requireCsvImportEnabled() {
    const enabled = await this.featureFlagService.isEnabled(FEATURE_FLAG_KEYS.CSV_TRANSACTION_IMPORT_ENABLED, false);
    if (!enabled) throw new ServiceUnavailableError('CSV import is not enabled yet.');
  }

  // Read-only — parses headers + a few sample rows and suggests a column
  // mapping for the user to confirm/correct. No transactions are created.
  async previewCsvImport(csvText) {
    await this.#requireCsvImportEnabled();
    const { headers, rows } = this.csvAdapter.parseCsvText(csvText);
    const suggestedMapping = this.csvAdapter.detectColumns(headers);
    return { headers, suggestedMapping, sampleRows: rows.slice(0, CSV_PREVIEW_SAMPLE_SIZE) };
  }

  // Sequential per-row processing (not batched) — same "sequential by
  // design" posture as portfolio.service.js's importFromCsv, so a
  // duplicate-key rejection on one row can't affect any other row's
  // outcome. Never throws for a single bad/duplicate row — those are
  // reported back in the counts instead, matching the Ledgerly-inspired
  // spec's "never create placeholder rows for unparseable lines" +
  // inserted/duplicate/skipped result shape.
  async importFromCsv(userId, csvText, mapping) {
    await this.#requireCsvImportEnabled();
    const { rows } = this.csvAdapter.parseCsvText(csvText);
    const counts = { inserted: 0, duplicate: 0, skipped: 0 };

    for (const rawRow of rows) {
      const parsed = this.csvAdapter.parseRow(rawRow, mapping);
      if (!parsed) {
        counts.skipped += 1;
        continue;
      }

      let category = parsed.category && EXPENSE_CATEGORIES.includes(parsed.category) ? parsed.category : null;
      let aiCategorized = false;
      let tags = [];
      if (!category) {
        // eslint-disable-next-line no-await-in-loop -- sequential by design, see comment above
        const enabledRules = await this.ruleRepo.findEnabledForUser(userId);
        const matchedRule = findMatchingRule(enabledRules, parsed.description);
        if (matchedRule) {
          category = matchedRule.thenCategory;
          if (matchedRule.thenTag) tags = [matchedRule.thenTag];
        } else if (parsed.description) {
          // eslint-disable-next-line no-await-in-loop -- sequential by design, see comment above
          category = await this.categorizer.categorize(parsed.description, userId);
          aiCategorized = true;
        } else {
          category = 'Other';
        }
      }

      const fingerprint = buildFingerprint({
        date: parsed.date, description: parsed.description, amount: parsed.amount, type: parsed.type,
      });

      try {
        // eslint-disable-next-line no-await-in-loop -- sequential by design, see comment above
        const transaction = await this.transactionRepo.create(userId, {
          type: parsed.type,
          amount: parsed.amount,
          category,
          description: parsed.description,
          date: parsed.date,
          aiCategorized,
          tags,
          fingerprint,
          source: 'csv_import',
        });
        counts.inserted += 1;
        this.eventBus.emit('transaction.created', { userId, transactionId: transaction._id });
      } catch (err) {
        if (err.code === MONGO_DUPLICATE_KEY_ERROR_CODE) counts.duplicate += 1;
        else counts.skipped += 1;
      }
    }

    return counts;
  }

  async addTransaction(userId, { type, amount, category, description, date, isRecurring, recurringFrequency, tags }) {
    let aiCategorized = false;
    let finalTags = tags || [];

    if (!category) {
      const enabledRules = await this.ruleRepo.findEnabledForUser(userId);
      const matchedRule = findMatchingRule(enabledRules, description);
      if (matchedRule) {
        category = matchedRule.thenCategory;
        if (matchedRule.thenTag) finalTags = [...new Set([...finalTags, matchedRule.thenTag])];
      } else if (description) {
        category = await this.categorizer.categorize(description, userId);
        aiCategorized = true;
      }
    }

    const fingerprint = buildFingerprint({ date, description, amount, type });

    let transaction;
    try {
      transaction = await this.transactionRepo.create(userId, {
        type,
        amount,
        category,
        description,
        date,
        isRecurring,
        recurringFrequency,
        aiCategorized,
        tags: finalTags,
        fingerprint,
      });
    } catch (err) {
      if (err.code === MONGO_DUPLICATE_KEY_ERROR_CODE) {
        throw new ValidationError('A transaction with this date, description, amount, and type already exists.');
      }
      throw err;
    }

    this.eventBus.emit('transaction.created', { userId, transactionId: transaction._id });
    return transaction;
  }

  async updateTransaction(userId, id, data) {
    const updates = {};
    for (const field of ['type', 'amount', 'category', 'description', 'date', 'isRecurring', 'recurringFrequency', 'tags']) {
      if (data[field] !== undefined) updates[field] = data[field];
    }
    const transaction = await this.transactionRepo.updateById(userId, id, updates);
    if (!transaction) throw new NotFoundError('Transaction');
    return transaction;
  }

  async deleteTransaction(userId, id) {
    const deleted = await this.transactionRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Transaction');
  }

  async getTransactions(userId, filters, options) {
    return this.transactionRepo.findAll(userId, filters, options);
  }

  async getSummary(userId) {
    const thisMonthBounds = monthBounds(0);
    const lastMonthBounds = monthBounds(-1);

    const [thisMonthRows, lastMonthRows] = await Promise.all([
      this.transactionRepo.getMonthlySummary(userId, thisMonthBounds.year, thisMonthBounds.month),
      this.transactionRepo.getMonthlySummary(userId, lastMonthBounds.year, lastMonthBounds.month),
    ]);

    const byCategory = {};
    let thisMonthExpenseTotal = 0;
    for (const row of thisMonthRows) {
      if (row._id.type !== 'expense') continue;
      byCategory[row._id.category] = row.total;
      thisMonthExpenseTotal += row.total;
    }

    const lastMonthExpenseTotal = lastMonthRows
      .filter((row) => row._id.type === 'expense')
      .reduce((sum, row) => sum + row.total, 0);

    const topCategories = Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_CATEGORIES_LIMIT)
      .map(([category, total]) => ({ category, total }));

    return { thisMonth: thisMonthExpenseTotal, lastMonth: lastMonthExpenseTotal, byCategory, topCategories };
  }

  async getBudgets(userId) {
    const { year, month } = monthBounds(0);
    const [budgetDoc, summaryRows] = await Promise.all([
      this.budgetRepo.findByMonthYear(userId, year, month),
      this.transactionRepo.getMonthlySummary(userId, year, month),
    ]);

    const spentByCategory = {};
    for (const row of summaryRows) {
      if (row._id.type === 'expense') spentByCategory[row._id.category] = row.total;
    }

    const budgets = (budgetDoc?.budgets || []).map(({ category, limit }) => ({
      category,
      limit,
      spent: spentByCategory[category] || 0,
    }));

    return { year, month, budgets };
  }

  async setBudget(userId, category, limit) {
    const { year, month } = monthBounds(0);
    return this.budgetRepo.upsertBudgetLine(userId, year, month, category, limit);
  }

  async copyBudgetsFromPreviousMonth(userId) {
    const current = monthBounds(0);
    const previous = monthBounds(-1);
    const previousDoc = await this.budgetRepo.findByMonthYear(userId, previous.year, previous.month);
    const lines = previousDoc?.budgets || [];

    await Promise.all(
      lines.map(({ category, limit }) =>
        this.budgetRepo.upsertBudgetLine(userId, current.year, current.month, category, limit)
      )
    );

    return this.getBudgets(userId);
  }
}

const expenseService = new ExpenseService();
module.exports = expenseService;
module.exports.ExpenseService = ExpenseService;
module.exports.buildFingerprint = buildFingerprint;
module.exports.findMatchingRule = findMatchingRule;
