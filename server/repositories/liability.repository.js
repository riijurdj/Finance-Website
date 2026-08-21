const Liability = require('../models/Liability.model');
const BaseRepository = require('./base.repository');

class LiabilityRepository extends BaseRepository {
  constructor() {
    super(Liability);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new LiabilityRepository();
