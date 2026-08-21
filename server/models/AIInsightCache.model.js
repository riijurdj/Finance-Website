const mongoose = require('mongoose');

const AIInsightCacheSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // 'YYYY-MM-DD' IST
  // Holds the Financial Brief object (Sprint 6) — { netWorth, healthScore,
  // savingsRate, greeting, highlights }. Mixed rather than a fixed sub-schema
  // since this cache is a generic "one AI-generated payload per user per
  // day" slot, not specific to any one shape.
  insights: mongoose.Schema.Types.Mixed,
  generatedAt: { type: Date, default: Date.now },
});

AIInsightCacheSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AIInsightCache', AIInsightCacheSchema);
