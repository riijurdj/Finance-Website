const TransactionCandidate = require('../models/TransactionCandidate.model');
const BaseRepository = require('./base.repository');

class TransactionCandidateRepository extends BaseRepository {
  constructor() {
    super(TransactionCandidate);
  }

  async findPendingForUser(userId) {
    return this.Model.find({ userId, status: 'pending' }).sort({ extractedDate: -1 }).lean();
  }

  // Idempotency check before creating a new candidate from a re-synced email —
  // sourceMessageId is only set for Gmail-sourced candidates.
  async findBySourceMessageId(userId, sourceMessageId) {
    return this.Model.findOne({ userId, sourceMessageId }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new TransactionCandidateRepository();
