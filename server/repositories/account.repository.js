const Account = require('../models/Account.model');
const BaseRepository = require('./base.repository');

class AccountRepository extends BaseRepository {
  constructor() {
    super(Account);
  }

  // Accounts feed net worth directly — unpaginated, like Holding's findAllForUser.
  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new AccountRepository();
