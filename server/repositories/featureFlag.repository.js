const FeatureFlag = require('../models/FeatureFlag.model');

// Not user-scoped — global config, same reasoning as StockCacheRepository.
class FeatureFlagRepository {
  async findAll() {
    return FeatureFlag.find().sort({ key: 1 }).lean();
  }

  async findByKey(key) {
    return FeatureFlag.findOne({ key }).lean();
  }

  async upsert(key, { enabled, description }) {
    const update = { enabled };
    if (description !== undefined) update.description = description;
    return FeatureFlag.findOneAndUpdate(
      { key },
      { $set: update, $setOnInsert: { key } },
      { new: true, upsert: true, runValidators: true }
    ).lean();
  }
}

module.exports = new FeatureFlagRepository();
module.exports.FeatureFlagRepository = FeatureFlagRepository;
