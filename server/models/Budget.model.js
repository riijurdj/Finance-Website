const mongoose = require('mongoose');

const BudgetLineSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true },
    limit: { type: Number, required: true, min: 0 },
    // Which BUDGET_ALERT_THRESHOLDS (e.g. 70, 90) already triggered an email
    // this month for this category — prevents re-sending on every subsequent
    // transaction once a threshold has fired once.
    alertsSent: { type: [Number], default: [] },
  },
  { _id: false }
);

const BudgetSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true },
    budgets: [BudgetLineSchema],
  },
  { timestamps: true }
);

BudgetSchema.index({ userId: 1, year: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('Budget', BudgetSchema);
