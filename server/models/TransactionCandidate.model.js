const mongoose = require('mongoose');

const TransactionCandidateSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rawSource: { type: String, enum: ['gmail', 'pdf'], required: true },
    // Gmail message id — lets syncGmail skip re-creating a candidate for an
    // email it has already seen. Null for non-Gmail sources (e.g. Sprint 4's
    // PDF import).
    sourceMessageId: { type: String, default: null },
    extractedAmount: { type: Number, required: true, min: 0 },
    extractedType: { type: String, enum: ['expense', 'income'], required: true },
    extractedMerchant: { type: String, trim: true, maxlength: 100, default: null },
    extractedDate: { type: Date, required: true },
    suggestedCategory: { type: String, default: null },
    confidence: { type: String, enum: ['high', 'low'], required: true },
    status: { type: String, enum: ['pending', 'confirmed', 'rejected'], default: 'pending' },
    // The short preview text the extraction was parsed from — never the full
    // email body / PDF page, per the project's "never log full transaction
    // descriptions" rule. Capped defensively at the schema level too.
    rawSnippet: { type: String, trim: true, maxlength: 300, default: null },
  },
  { timestamps: true }
);

TransactionCandidateSchema.index({ userId: 1, status: 1, createdAt: -1 });
TransactionCandidateSchema.index({ userId: 1, sourceMessageId: 1 });

module.exports = mongoose.model('TransactionCandidate', TransactionCandidateSchema);
