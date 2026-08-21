const { NotFoundError } = require('../utils/errors');

class BaseRepository {
  constructor(Model) {
    this.Model = Model;
  }

  async findAll(userId, filters = {}, options = {}) {
    const { page = 1, limit = 20, sort = { createdAt: -1 } } = options;
    const query = { userId, ...filters };

    const [data, total] = await Promise.all([
      this.Model.find(query).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      this.Model.countDocuments(query),
    ]);

    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }

  async findById(userId, id) {
    // userId check prevents user A from accessing user B's data by guessing IDs
    return this.Model.findOne({ _id: id, userId }).lean();
  }

  async requireById(userId, id) {
    const doc = await this.findById(userId, id);
    if (!doc) throw new NotFoundError(this.Model.modelName);
    return doc;
  }

  async create(userId, data) {
    const doc = await this.Model.create({ ...data, userId });
    return doc.toObject();
  }

  async updateById(userId, id, data) {
    return this.Model.findOneAndUpdate(
      { _id: id, userId },
      { $set: data },
      { new: true, runValidators: true }
    ).lean();
  }

  async deleteById(userId, id) {
    const result = await this.Model.findOneAndDelete({ _id: id, userId });
    return !!result;
  }
}

module.exports = BaseRepository;
