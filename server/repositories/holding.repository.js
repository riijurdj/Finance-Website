const Holding = require('../models/Holding.model');
const BaseRepository = require('./base.repository');

class HoldingRepository extends BaseRepository {
  constructor() {
    super(Holding);
  }

  // Portfolio isn't paginated — a user's full holding list is what both the
  // holdings table and the summary calculation need.
  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new HoldingRepository();
