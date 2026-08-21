const Rule = require('../models/Rule.model');
const BaseRepository = require('./base.repository');

class RuleRepository extends BaseRepository {
  constructor() {
    super(Rule);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  // Used by expense.service.js on every new transaction — only enabled rules
  // matter for matching, .lean() keeps it cheap since this runs on every add.
  async findEnabledForUser(userId) {
    return this.Model.find({ userId, enabled: true }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new RuleRepository();
