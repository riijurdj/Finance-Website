const mongoose = require('mongoose');
const { ACTION_TYPES } = require('../config/constants');

// Sprint 7 — AI Actions audit trail. One doc per proposed action, whether or
// not it's ever confirmed. `payload` is the action's user-facing params
// (what Gemini/the frontend proposed); `previousState` is server-captured
// state needed to reverse the mutation on undo — never client-supplied.
const AuditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actionType: {
      type: String,
      enum: Object.values(ACTION_TYPES),
      required: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    previousState: { type: mongoose.Schema.Types.Mixed, default: null },
    resultState: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ['proposed', 'confirmed', 'executed', 'undone', 'expired'],
      default: 'proposed',
    },
    humanReadable: { type: String, required: true },
    proposalExpiresAt: { type: Date, required: true },
    undoExpiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

AuditLogSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', AuditLogSchema);
