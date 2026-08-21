const Category = require('../models/Category.model');
const BaseRepository = require('./base.repository');

class CategoryRepository extends BaseRepository {
  constructor() {
    super(Category);
  }

  async findAllForUser(userId) {
    return this.Model.find({ userId }).sort({ name: 1 }).lean();
  }

  // Case-insensitive lookup, matching the model's collation-based unique
  // index — used by category.service.js to recover an existing category
  // after a duplicate-key error, and to check a name against the custom
  // list before creating.
  async findByName(userId, name) {
    return this.Model.findOne({ userId, name }).collation({ locale: 'en', strength: 2 }).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new CategoryRepository();
