const Budget = require('../models/Budget.model');
const BaseRepository = require('./base.repository');

class BudgetRepository extends BaseRepository {
  constructor() {
    super(Budget);
  }

  async findByMonthYear(userId, year, month) {
    return this.Model.findOne({ userId, year, month }).lean();
  }

  // Update the limit if this category already has a budget line for the month,
  // otherwise push a new line — creating the month's Budget doc if it doesn't
  // exist yet. Two-step to avoid duplicate array entries for the same category.
  async upsertBudgetLine(userId, year, month, category, limit) {
    const updatedExisting = await this.Model.findOneAndUpdate(
      { userId, year, month, 'budgets.category': category },
      { $set: { 'budgets.$.limit': limit } },
      { new: true }
    );
    if (updatedExisting) return updatedExisting.toObject();

    const withNewLine = await this.Model.findOneAndUpdate(
      { userId, year, month },
      { $push: { budgets: { category, limit } }, $setOnInsert: { userId, year, month } },
      { new: true, upsert: true }
    );
    return withNewLine.toObject();
  }

  // Undo-only: reverses upsertBudgetLine's "created a new line" branch when
  // an AI action's undo needs to restore "no budget existed for this
  // category" rather than a specific prior limit (server/services/
  // action.service.js). Never exposed via a route — undo is the only caller.
  async removeBudgetLine(userId, year, month, category) {
    return this.Model.findOneAndUpdate(
      { userId, year, month },
      { $pull: { budgets: { category } } },
      { new: true }
    ).lean();
  }

  // $addToSet — idempotent, safe even if called twice for the same threshold.
  async markAlertSent(userId, year, month, category, threshold) {
    return this.Model.findOneAndUpdate(
      { userId, year, month, 'budgets.category': category },
      { $addToSet: { 'budgets.$.alertsSent': threshold } },
      { new: true }
    ).lean();
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ year: -1, month: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new BudgetRepository();
