const GmailConnection = require('../models/GmailConnection.model');
const BaseRepository = require('./base.repository');

class GmailConnectionRepository extends BaseRepository {
  constructor() {
    super(GmailConnection);
  }

  async findByUser(userId) {
    return this.Model.findOne({ userId }).lean();
  }

  // Every connected user — the daily auto-sync job (Sprint 4 improvement
  // plan) iterates this instead of relying on a manual "Sync now" click.
  async findAllConnected() {
    return this.Model.find({}).lean();
  }

  async upsertForUser(userId, data) {
    return this.Model.findOneAndUpdate(
      { userId },
      { $set: data, $setOnInsert: { userId } },
      { new: true, upsert: true }
    ).lean();
  }

  async deleteForUser(userId) {
    return this.Model.deleteOne({ userId });
  }
}

module.exports = new GmailConnectionRepository();
