const NetWorthSnapshot = require('../models/NetWorthSnapshot.model');

class NetWorthSnapshotRepository {
  async findByUserDate(userId, date) {
    return NetWorthSnapshot.findOne({ userId, date }).lean();
  }

  async upsert(userId, date, data) {
    return NetWorthSnapshot.findOneAndUpdate(
      { userId, date },
      { $set: data },
      { new: true, upsert: true }
    ).lean();
  }

  // Most recent snapshot strictly before `date` — the comparison baseline
  // for "what changed since last time," whatever that last time was.
  async findMostRecentBefore(userId, date) {
    return NetWorthSnapshot.findOne({ userId, date: { $lt: date } }).sort({ date: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return NetWorthSnapshot.deleteMany({ userId });
  }
}

module.exports = new NetWorthSnapshotRepository();
