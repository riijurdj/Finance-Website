const defaultRuleRepo = require('../repositories/rule.repository');
const { NotFoundError } = require('../utils/errors');

class RuleService {
  constructor(ruleRepo = defaultRuleRepo) {
    this.ruleRepo = ruleRepo;
  }

  async getRules(userId) {
    return this.ruleRepo.findAllForUser(userId);
  }

  async addRule(userId, { whenText, thenCategory, thenTag, enabled }) {
    return this.ruleRepo.create(userId, {
      whenText,
      thenCategory,
      thenTag: thenTag || null,
      enabled: enabled !== undefined ? enabled : true,
    });
  }

  async updateRule(userId, id, data) {
    const updates = {};
    for (const field of ['whenText', 'thenCategory', 'thenTag', 'enabled']) {
      if (data[field] !== undefined) updates[field] = data[field];
    }
    const rule = await this.ruleRepo.updateById(userId, id, updates);
    if (!rule) throw new NotFoundError('Rule');
    return rule;
  }

  async deleteRule(userId, id) {
    const deleted = await this.ruleRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Rule');
  }
}

const ruleService = new RuleService();
module.exports = ruleService;
module.exports.RuleService = RuleService;
