const defaultLiabilityRepo = require('../repositories/liability.repository');
const { NotFoundError } = require('../utils/errors');

class LiabilityService {
  constructor(liabilityRepo = defaultLiabilityRepo) {
    this.liabilityRepo = liabilityRepo;
  }

  async getLiabilities(userId) {
    return this.liabilityRepo.findAllForUser(userId);
  }

  async addLiability(userId, { name, type, balance, minimumPayment }) {
    return this.liabilityRepo.create(userId, {
      name,
      type,
      balance,
      minimumPayment: minimumPayment ?? null,
      lastUpdated: new Date(),
    });
  }

  async updateLiability(userId, id, { name, type, balance, minimumPayment }) {
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (type !== undefined) updates.type = type;
    if (minimumPayment !== undefined) updates.minimumPayment = minimumPayment;
    if (balance !== undefined) {
      updates.balance = balance;
      updates.lastUpdated = new Date();
    }

    const liability = await this.liabilityRepo.updateById(userId, id, updates);
    if (!liability) throw new NotFoundError('Liability');
    return liability;
  }

  async deleteLiability(userId, id) {
    const deleted = await this.liabilityRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Liability');
  }
}

const liabilityService = new LiabilityService();
module.exports = liabilityService;
module.exports.LiabilityService = LiabilityService;
