const defaultAccountRepo = require('../repositories/account.repository');
const { NotFoundError } = require('../utils/errors');

class AccountService {
  constructor(accountRepo = defaultAccountRepo) {
    this.accountRepo = accountRepo;
  }

  async getAccounts(userId) {
    return this.accountRepo.findAllForUser(userId);
  }

  async addAccount(userId, { name, type, balance, institution }) {
    return this.accountRepo.create(userId, {
      name,
      type,
      balance,
      institution: institution || null,
      lastUpdated: new Date(),
    });
  }

  async updateAccount(userId, id, { name, type, balance, institution }) {
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (type !== undefined) updates.type = type;
    if (institution !== undefined) updates.institution = institution;
    if (balance !== undefined) {
      updates.balance = balance;
      updates.lastUpdated = new Date();
    }

    const account = await this.accountRepo.updateById(userId, id, updates);
    if (!account) throw new NotFoundError('Account');
    return account;
  }

  async deleteAccount(userId, id) {
    const deleted = await this.accountRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Account');
  }
}

const accountService = new AccountService();
module.exports = accountService;
module.exports.AccountService = AccountService;
