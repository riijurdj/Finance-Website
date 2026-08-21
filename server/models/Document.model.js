const mongoose = require('mongoose');

// Sprint 2 (CSV Import + Document Persistence) — metadata row per uploaded
// file; the actual bytes live in GridFS (see server/utils/gridfs.js),
// referenced here by gridFsFileId. status mirrors the Ledgerly-inspired
// spec's queued/stored/review vocabulary, though this app has no async
// processing pipeline yet — every current upload path sets 'stored'
// immediately after the GridFS write succeeds; 'queued'/'review' are
// reserved for a future async-extraction flow.
const DocumentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true, trim: true, maxlength: 255 },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    gridFsFileId: { type: mongoose.Schema.Types.ObjectId, required: true },
    status: { type: String, enum: ['queued', 'stored', 'review'], default: 'stored' },
    source: { type: String, enum: ['upload', 'gmail_auto', 'pdf_import'], default: 'upload' },
  },
  { timestamps: true }
);

DocumentSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Document', DocumentSchema);
