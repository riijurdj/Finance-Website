const defaultFeatureFlagRepo = require('../repositories/featureFlag.repository');

class FeatureFlagService {
  constructor(featureFlagRepo = defaultFeatureFlagRepo) {
    this.featureFlagRepo = featureFlagRepo;
  }

  // `defaultValue` is the caller's choice, not a hardcoded global default —
  // a flag gating a BRAND NEW feature should default to false (fail closed,
  // gradual rollout); a flag acting as a KILL SWITCH on an already-shipped
  // feature must default to true (fail open), or the mere absence of a flag
  // row would silently break that feature the moment this code deploys,
  // before any admin has ever touched the flag.
  async isEnabled(key, defaultValue = false) {
    const flag = await this.featureFlagRepo.findByKey(key);
    if (!flag) return defaultValue;
    return flag.enabled;
  }

  async getAll() {
    return this.featureFlagRepo.findAll();
  }

  async setFlag(key, enabled, description) {
    return this.featureFlagRepo.upsert(key, { enabled, description });
  }
}

const featureFlagService = new FeatureFlagService();
module.exports = featureFlagService;
module.exports.FeatureFlagService = FeatureFlagService;
