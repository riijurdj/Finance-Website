const mongoose = require('mongoose');

// One doc per user per IST calendar day — captured lazily whenever an
// analytics endpoint runs (no cron job exists for this yet), so real history
// accumulates naturally as the user actually uses the app. See
// analytics.service.js's #captureSnapshotIfNeeded. Carries both net worth AND
// the Health Score together (captured at the same trigger point) rather than
// two near-duplicate snapshot models.
const NetWorthSnapshotSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // 'YYYY-MM-DD' IST — see server/utils/dateKey.js
    netWorth: { type: Number, required: true },
    cash: { type: Number, required: true },
    investments: { type: Number, required: true },
    other: { type: Number, required: true },
    liabilitiesTotal: { type: Number, required: true },
    healthScore: { type: Number, default: null },
    subScores: {
      savings: { type: Number, default: null },
      emergencyFund: { type: Number, default: null },
      debt: { type: Number, default: null },
      investing: { type: Number, default: null },
      diversification: { type: Number, default: null },
      spendingControl: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

NetWorthSnapshotSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('NetWorthSnapshot', NetWorthSnapshotSchema);
