const defaultTagRepo = require('../repositories/tag.repository');
const { NotFoundError } = require('../utils/errors');
const { MONGO_DUPLICATE_KEY_ERROR_CODE } = require('../config/constants');

class TagService {
  constructor(tagRepo = defaultTagRepo) {
    this.tagRepo = tagRepo;
  }

  async getTags(userId) {
    return this.tagRepo.findAllForUser(userId);
  }

  async createTag(userId, name) {
    const trimmed = name.trim();
    try {
      return await this.tagRepo.create(userId, { name: trimmed });
    } catch (err) {
      // A case-insensitive duplicate isn't a user error here — the "type a
      // new tag" flow should just attach the existing tag rather than fail.
      if (err.code === MONGO_DUPLICATE_KEY_ERROR_CODE) {
        const existing = await this.tagRepo.findByName(userId, trimmed);
        if (existing) return existing;
      }
      throw err;
    }
  }

  async deleteTag(userId, id) {
    const deleted = await this.tagRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Tag');
  }
}

const tagService = new TagService();
module.exports = tagService;
module.exports.TagService = TagService;
