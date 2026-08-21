const mongoose = require('mongoose');
const Transaction = require('../models/Transaction.model');
const BaseRepository = require('./base.repository');

class TransactionRepository extends BaseRepository {
  constructor() {
    super(Transaction);
  }

  // { _id: { type, category }, total, count } per type+category for one month
  async getMonthlySummary(userId, year, month) {
    return this.Model.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: new Date(year, month - 1, 1), $lt: new Date(year, month, 1) },
        },
      },
      { $group: { _id: { type: '$type', category: '$category' }, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
  }

  // { _id: { year, month, type }, total } for the last N months, oldest first.
  // Upper-bounded at "now" — without it, a future-dated transaction (a typo'd
  // year, or a deliberately post-dated entry) shows up as an extra out-of-range
  // month, breaking the chart's own "Last N Months" label (a real bug, caught
  // live during Dashboard QA: one 2027-dated entry squashed the entire actual
  // 6-month chart flat against the axis).
  async getCashFlowByMonth(userId, months = 6) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    return this.Model.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId), date: { $gte: startDate, $lte: new Date() } } },
      {
        $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' }, type: '$type' },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);
  }

  // Used by the data-export feature — the full, un-paginated history.
  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ date: -1 }).lean();
  }

  // { _id: { year, month, category }, total } for expense-type transactions
  // over the last N months — the per-category history anomalyDetector.js and
  // spendingAnalyzer.js need (getMonthlySummary only covers one month at a time).
  async getCategoryMonthlyTotals(userId, months = 4) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    return this.Model.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(userId), type: 'expense', date: { $gte: startDate, $lte: new Date() } } },
      {
        $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' }, category: '$category' },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);
  }

  // Raw (non-aggregated) transactions from the last N months — used by
  // recurringExpenseDetector.js, which needs individual dates/amounts, not sums.
  async findRecentForUser(userId, months = 6) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    return this.Model.find({ userId, date: { $gte: startDate, $lte: new Date() } }).sort({ date: 1 }).lean();
  }

  // Newest N transactions regardless of type — Dashboard's "Recent Activity"
  // widget (Sprint 4 improvement plan). Uses createdAt as the tiebreaker so
  // two same-day transactions still order by entry order, not just date.
  async findRecentTransactions(userId, limit = 5) {
    return this.Model.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(limit).lean();
  }

  // Narrows candidates for the Financial Inbox's dedup check (server/services/
  // dedup.service.js does the fuzzy description comparison on the result) —
  // exact amount match, date within ±windowDays.
  async findNearMatches(userId, amount, date, windowDays = 1) {
    const windowMs = windowDays * 24 * 60 * 60 * 1000;
    const from = new Date(date.getTime() - windowMs);
    const to = new Date(date.getTime() + windowMs);
    return this.Model.find({ userId, amount, date: { $gte: from, $lte: to } }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new TransactionRepository();
