const DismissedRecurringPattern = require('../models/DismissedRecurringPattern.model');
const BaseRepository = require('./base.repository');

class DismissedRecurringPatternRepository extends BaseRepository {
  constructor() {
    super(DismissedRecurringPattern);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).lean();
  }

  async countForUser(userId) {
    return this.Model.countDocuments({ userId });
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new DismissedRecurringPatternRepository();
