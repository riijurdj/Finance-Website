const mongoose = require('mongoose');

const AIUsageSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // 'YYYY-MM-DD' IST — see utils/dateKey.js
  count: { type: Number, default: 0 },
});

AIUsageSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('AIUsage', AIUsageSchema);
