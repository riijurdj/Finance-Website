const mongoose = require('mongoose');
const defaultAuditLogRepo = require('../repositories/auditLog.repository');
const defaultBudgetRepo = require('../repositories/budget.repository');
const defaultGoalRepo = require('../repositories/goal.repository');
const defaultTransactionRepo = require('../repositories/transaction.repository');
const defaultExpenseService = require('./expense.service');
const defaultGoalService = require('./goal.service');
const defaultFeatureFlagService = require('./featureFlag.service');
const defaultCategoryService = require('./category.service');
const defaultUserRepo = require('../repositories/user.repository');
const { isDuplicateTransaction } = require('./dedup.service');
const { ValidationError, NotFoundError, ServiceUnavailableError } = require('../utils/errors');
const { formatINR } = require('../utils/indianFormat');
const logger = require('../utils/logger');
const {
  ACTION_TYPES, AI_ACTION_UNDO_WINDOW_MS, AI_ACTION_PROPOSAL_TTL_MS, FEATURE_FLAG_KEYS,
} = require('../config/constants');

const GOAL_FIELDS = ['name', 'targetAmount', 'currentAmount', 'targetDate', 'monthlyContribution', 'category'];

function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}

function stripDocMeta({ _id, userId, createdAt, updatedAt, __v, ...rest }) {
  return rest;
}

// Sprint 7 — AI Actions: propose → explicit confirm → execute → audit log →
// 60-second undo, per 17_product_strategy.md §10. Deliberately a SMALL,
// explicit allow-list (ACTION_TYPES) — every mutation is delegated to an
// EXISTING service method (expenseService/goalService), never duplicated
// here. This is the first feature where AI output can cause a real
// mutation, so every propose()/confirm()/undo() call is userId-scoped via
// BaseRepository's findById/requireById — a proposal from user A is simply
// invisible to user B, not just "blocked."
class ActionService {
  constructor(
    auditLogRepo = defaultAuditLogRepo,
    budgetRepo = defaultBudgetRepo,
    goalRepo = defaultGoalRepo,
    transactionRepo = defaultTransactionRepo,
    expenseService = defaultExpenseService,
    goalService = defaultGoalService,
    featureFlagService = defaultFeatureFlagService,
    categoryService = defaultCategoryService,
    userRepo = defaultUserRepo
  ) {
    this.auditLogRepo = auditLogRepo;
    this.budgetRepo = budgetRepo;
    this.goalRepo = goalRepo;
    this.transactionRepo = transactionRepo;
    this.expenseService = expenseService;
    this.goalService = goalService;
    this.featureFlagService = featureFlagService;
    this.categoryService = categoryService;
    this.userRepo = userRepo;
  }

  // Admin kill switch (added alongside the admin panel) — defaults to
  // ENABLED (true) so the mere absence of a flag row never silently breaks
  // this already-shipped feature on deploy. Gates propose()/confirm() only
  // — undo() stays reachable regardless, so a user can always reverse an
  // already-executed mutation even if AI Actions have since been disabled.
  async #requireEnabled() {
    const enabled = await this.featureFlagService.isEnabled(FEATURE_FLAG_KEYS.AI_ACTIONS_ENABLED, true);
    if (!enabled) throw new ServiceUnavailableError('AI Actions are temporarily disabled.');
  }

  async propose(userId, actionType, params = {}) {
    await this.#requireEnabled();
    const builder = {
      [ACTION_TYPES.ADJUST_BUDGET_LIMIT]: () => this.#proposeAdjustBudgetLimit(userId, params),
      [ACTION_TYPES.CREATE_GOAL]: () => this.#proposeCreateGoal(params),
      [ACTION_TYPES.UPDATE_GOAL]: () => this.#proposeUpdateGoal(userId, params),
      [ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION]: () => this.#proposeDeleteDuplicateTransaction(userId, params),
      [ACTION_TYPES.ADD_TRANSACTION]: () => this.#proposeAddTransaction(userId, params),
    }[actionType];
    if (!builder) throw new ValidationError('Unsupported action type', 'actionType');

    const { payload, previousState, humanReadable } = await builder();
    const now = Date.now();

    const proposed = await this.auditLogRepo.create(userId, {
      actionType,
      payload,
      previousState,
      status: 'proposed',
      humanReadable,
      proposalExpiresAt: new Date(now + AI_ACTION_PROPOSAL_TTL_MS),
    });

    // UI Overhaul Phase 1 — aiAutoConfirm toggle: skip the manual Confirm tap
    // and execute immediately. Still goes through the real confirm() path
    // (same audit trail, same undo window) — this is a UX shortcut, not a
    // different code path. Falls back to leaving it 'proposed' if confirm
    // fails for any reason (e.g. the flag flipped off between the two
    // calls), so the user can still confirm manually instead of losing the
    // proposal outright.
    const user = await this.userRepo.findByPk(userId);
    if (user?.aiAutoConfirm) {
      try {
        return await this.confirm(userId, proposed._id);
      } catch (err) {
        // Not fully silent — surfaced via logger so a failed auto-confirm is
        // observable in ops, never just disappears. `proposed` here always
        // reflects the AuditLog's real DB status (still 'proposed'): confirm()
        // only writes 'executed' as its own last statement, so any throw
        // before that completes means the mutation genuinely did not happen.
        logger.warn('Auto-confirm failed, leaving action proposed for manual confirm', {
          userId, actionId: String(proposed._id), actionType, error: err.message,
        });
        return proposed;
      }
    }

    return proposed;
  }

  async confirm(userId, id) {
    await this.#requireEnabled();
    const log = await this.auditLogRepo.findById(userId, id);
    if (!log) throw new NotFoundError('Action');
    if (log.status !== 'proposed') {
      throw new ValidationError('This action has already been confirmed, undone, or has expired.');
    }
    if (new Date(log.proposalExpiresAt).getTime() < Date.now()) {
      await this.auditLogRepo.updateById(userId, id, { status: 'expired' });
      throw new ValidationError('This proposal has expired — ask again for a fresh one.');
    }

    const execute = {
      [ACTION_TYPES.ADJUST_BUDGET_LIMIT]: () =>
        this.expenseService.setBudget(userId, log.payload.category, log.payload.newLimit),
      [ACTION_TYPES.CREATE_GOAL]: () => this.goalService.addGoal(userId, log.payload),
      [ACTION_TYPES.UPDATE_GOAL]: () => this.goalService.updateGoal(userId, log.payload.goalId, log.payload.updates),
      [ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION]: async () => {
        await this.expenseService.deleteTransaction(userId, log.payload.transactionId);
        return { deleted: true, transactionId: log.payload.transactionId };
      },
      [ACTION_TYPES.ADD_TRANSACTION]: () => this.expenseService.addTransaction(userId, log.payload),
    }[log.actionType];

    const resultState = await execute();

    return this.auditLogRepo.updateById(userId, id, {
      status: 'executed',
      resultState,
      undoExpiresAt: new Date(Date.now() + AI_ACTION_UNDO_WINDOW_MS),
    });
  }

  async undo(userId, id) {
    const log = await this.auditLogRepo.findById(userId, id);
    if (!log) throw new NotFoundError('Action');
    if (log.status !== 'executed') {
      throw new ValidationError('This action cannot be undone — it was never executed, or has already been undone.');
    }
    if (new Date(log.undoExpiresAt).getTime() < Date.now()) {
      throw new ValidationError('The 60-second undo window has expired.');
    }

    const reverse = {
      [ACTION_TYPES.ADJUST_BUDGET_LIMIT]: () => this.#undoAdjustBudgetLimit(userId, log),
      [ACTION_TYPES.CREATE_GOAL]: () => this.goalService.deleteGoal(userId, log.resultState._id),
      [ACTION_TYPES.UPDATE_GOAL]: () =>
        this.goalService.updateGoal(userId, log.payload.goalId, log.previousState.previousValues),
      [ACTION_TYPES.DELETE_DUPLICATE_TRANSACTION]: () => this.#undoDeleteDuplicateTransaction(userId, log),
      [ACTION_TYPES.ADD_TRANSACTION]: () => this.expenseService.deleteTransaction(userId, log.resultState._id),
    }[log.actionType];

    await reverse();
    return this.auditLogRepo.updateById(userId, id, { status: 'undone' });
  }

  async #proposeAdjustBudgetLimit(userId, { category, newLimit }) {
    if (!(await this.categoryService.isValidCategory(userId, category))) {
      throw new ValidationError('Invalid category', 'category');
    }
    if (typeof newLimit !== 'number' || newLimit <= 0) {
      throw new ValidationError('newLimit must be a positive number', 'newLimit');
    }

    const { budgets } = await this.expenseService.getBudgets(userId);
    const existing = budgets.find((b) => b.category === category);
    const previousLimit = existing ? existing.limit : null;

    return {
      payload: { category, newLimit },
      previousState: { previousLimit },
      humanReadable:
        `Change your ${category} budget from ` +
        `${previousLimit !== null ? formatINR(previousLimit) : 'no budget set'} to ${formatINR(newLimit)}`,
    };
  }

  async #undoAdjustBudgetLimit(userId, log) {
    const { previousLimit } = log.previousState;
    if (previousLimit === null) {
      const now = new Date();
      await this.budgetRepo.removeBudgetLine(userId, now.getFullYear(), now.getMonth() + 1, log.payload.category);
      return;
    }
    await this.expenseService.setBudget(userId, log.payload.category, previousLimit);
  }

  async #proposeCreateGoal({ name, targetAmount, targetDate, monthlyContribution, category }) {
    if (!name || typeof name !== 'string') throw new ValidationError('Goal name is required', 'name');
    if (typeof targetAmount !== 'number' || targetAmount <= 0) {
      throw new ValidationError('targetAmount must be a positive number', 'targetAmount');
    }

    const payload = {
      name,
      targetAmount,
      targetDate: targetDate || null,
      monthlyContribution: monthlyContribution || 0,
      category: category || null,
    };

    return {
      payload,
      previousState: null, // nothing existed before this — undo just deletes the created goal
      humanReadable:
        `Create a new goal "${name}" — target ${formatINR(targetAmount)}` +
        (targetDate ? ` by ${new Date(targetDate).toLocaleDateString('en-IN')}` : ''),
    };
  }

  async #proposeUpdateGoal(userId, { goalId, updates }) {
    if (!isValidObjectId(goalId)) throw new ValidationError('Invalid goal id', 'goalId');
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      throw new ValidationError('updates must be an object', 'updates');
    }
    const changedFields = Object.keys(updates).filter((f) => GOAL_FIELDS.includes(f));
    if (changedFields.length === 0) throw new ValidationError('At least one valid field to update is required', 'updates');

    const goal = await this.goalRepo.requireById(userId, goalId);

    const previousValues = {};
    const diffParts = [];
    for (const field of changedFields) {
      previousValues[field] = goal[field] ?? null;
      diffParts.push(`${field}: ${goal[field] ?? '—'} → ${updates[field]}`);
    }

    return {
      payload: { goalId, updates: Object.fromEntries(changedFields.map((f) => [f, updates[f]])) },
      previousState: { previousValues },
      humanReadable: `Update your goal "${goal.name}" (${diffParts.join(', ')})`,
    };
  }

  async #proposeDeleteDuplicateTransaction(userId, { transactionId }) {
    if (!isValidObjectId(transactionId)) throw new ValidationError('Invalid transaction id', 'transactionId');

    const tx = await this.transactionRepo.requireById(userId, transactionId);
    const nearMatches = (await this.transactionRepo.findNearMatches(userId, tx.amount, tx.date, 1)).filter(
      (m) => String(m._id) !== String(tx._id)
    );
    if (!isDuplicateTransaction(tx.description, nearMatches)) {
      throw new ValidationError(
        'This transaction was not flagged as a likely duplicate — refusing to delete it.',
        'transactionId'
      );
    }

    return {
      payload: { transactionId },
      previousState: tx, // full snapshot — undo recreates it verbatim
      humanReadable:
        `Delete this ${formatINR(tx.amount)} ${tx.category || 'Uncategorized'} transaction from ` +
        `${new Date(tx.date).toLocaleDateString('en-IN')} — it looks like a duplicate`,
    };
  }

  async #undoDeleteDuplicateTransaction(userId, log) {
    await this.transactionRepo.create(userId, stripDocMeta(log.previousState));
  }

  async #proposeAddTransaction(userId, { type, amount, category, description, date, isRecurring, recurringFrequency, tags }) {
    if (!['expense', 'income'].includes(type)) {
      throw new ValidationError('type must be "expense" or "income"', 'type');
    }
    if (typeof amount !== 'number' || amount <= 0) {
      throw new ValidationError('amount must be a positive number', 'amount');
    }
    if (category && !(await this.categoryService.isValidCategory(userId, category))) {
      throw new ValidationError('Invalid category', 'category');
    }
    const resolvedDate = date ? new Date(date) : new Date();
    if (Number.isNaN(resolvedDate.getTime())) {
      throw new ValidationError('Invalid date', 'date');
    }

    const payload = {
      type,
      amount,
      category: category || undefined,
      description: description || undefined,
      date: resolvedDate,
      isRecurring: isRecurring || false,
      recurringFrequency: recurringFrequency || undefined,
      tags: tags || [],
    };

    return {
      payload,
      previousState: null, // nothing existed before this — undo just deletes the created transaction
      humanReadable:
        `Add ${type === 'income' ? 'income' : 'an expense'} of ${formatINR(amount)}` +
        (category ? ` in ${category}` : '') +
        (description ? ` — "${description}"` : '') +
        ` on ${resolvedDate.toLocaleDateString('en-IN')}`,
    };
  }
}

const actionService = new ActionService();
module.exports = actionService;
module.exports.ActionService = ActionService;
