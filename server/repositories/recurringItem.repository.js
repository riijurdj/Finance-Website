const RecurringItem = require('../models/RecurringItem.model');
const BaseRepository = require('./base.repository');

class RecurringItemRepository extends BaseRepository {
  constructor() {
    super(RecurringItem);
  }

  async findAllForUser(userId, isSubscription) {
    return this.Model.find({ userId, isSubscription }).sort({ nextDate: 1, createdAt: -1 }).lean();
  }

  // Used by settings.service.js's export/cascade-delete, which need every
  // item regardless of Recurring vs Subscriptions.
  async findAllForUserUnfiltered(userId) {
    return this.Model.find({ userId }).lean();
  }

  // Used by the suggestion engine to exclude already-confirmed merchants,
  // and by the Dashboard's "Coming up" widget (both subscription and
  // non-subscription items together, hence no isSubscription filter here).
  async findActiveForUser(userId) {
    return this.Model.find({ userId, active: true }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new RecurringItemRepository();
