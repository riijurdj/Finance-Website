const Tag = require('../models/Tag.model');
const BaseRepository = require('./base.repository');

class TagRepository extends BaseRepository {
  constructor() {
    super(Tag);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ name: 1 }).lean();
  }

  // Case-insensitive lookup, matching the model's collation-based unique
  // index — used by tag.service.js to recover the existing tag after a
  // duplicate-key error instead of failing the "type a new tag" flow.
  async findByName(userId, name) {
    return this.Model.findOne({ userId, name }).collation({ locale: 'en', strength: 2 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new TagRepository();
