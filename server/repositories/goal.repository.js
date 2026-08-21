const Goal = require('../models/Goal.model');
const BaseRepository = require('./base.repository');

class GoalRepository extends BaseRepository {
  constructor() {
    super(Goal);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new GoalRepository();
