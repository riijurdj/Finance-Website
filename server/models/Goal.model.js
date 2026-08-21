const mongoose = require('mongoose');

const GoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    targetAmount: { type: Number, required: true, min: 0 },
    currentAmount: { type: Number, default: 0, min: 0 },
    // Optional — if set, requiredMonthlyContribution is computed backward from
    // it; if not, projectedCompletionDate is computed forward instead (see
    // goal.service.js). Not required-vs-optional at the schema level either way.
    targetDate: { type: Date, default: null },
    // Manually entered for now — no automatic contribution detection until the
    // Financial Inbox (Sprint 3+) can link transactions to a goal's category.
    monthlyContribution: { type: Number, default: 0, min: 0 },
    category: { type: String, trim: true, maxlength: 50, default: null },
  },
  { timestamps: true }
);

GoalSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Goal', GoalSchema);
