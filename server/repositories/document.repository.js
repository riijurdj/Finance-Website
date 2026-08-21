const Document = require('../models/Document.model');
const BaseRepository = require('./base.repository');

class DocumentRepository extends BaseRepository {
  constructor() {
    super(Document);
  }

  async findAllForUser(userId, limit = 100) {
    return this.Model.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
  }

  async deleteAllForUser(userId) {
    return this.Model.deleteMany({ userId });
  }
}

module.exports = new DocumentRepository();
