const IPOWatch = require('../models/IPOWatch.model');
const BaseRepository = require('./base.repository');

class IPOWatchRepository extends BaseRepository {
  constructor() {
    super(IPOWatch);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ expectedDate: 1, createdAt: -1 }).lean();
  }

  async findExisting(userId, name) {
    return this.Model.findOne({ userId, name }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }

  // Unscoped by design — the only caller is the internal ipoReminder cron
  // job, never a route, same posture as gmailConnectionRepo.findAllConnected()
  // and watchlistRepo.findAllWithPendingAlerts().
  async findAllWithPendingReminders(beforeDate) {
    return this.Model.find({
      reminderSentAt: null,
      expectedDate: { $ne: null, $lte: beforeDate },
    }).lean();
  }

  async markReminderSent(id) {
    return this.Model.updateOne({ _id: id }, { $set: { reminderSentAt: new Date() } });
  }
}

module.exports = new IPOWatchRepository();
module.exports.IPOWatchRepository = IPOWatchRepository;
