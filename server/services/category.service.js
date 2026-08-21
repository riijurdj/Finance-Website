const defaultCategoryRepo = require('../repositories/category.repository');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { MONGO_DUPLICATE_KEY_ERROR_CODE, EXPENSE_CATEGORIES } = require('../config/constants');

function isBuiltIn(name) {
  const lower = name.trim().toLowerCase();
  return EXPENSE_CATEGORIES.some((c) => c.toLowerCase() === lower);
}

class CategoryService {
  constructor(categoryRepo = defaultCategoryRepo) {
    this.categoryRepo = categoryRepo;
  }

  // { builtIn, custom } — the shape the Settings "Categories" page renders:
  // built-ins are read-only (no _id, can't be deleted), custom ones are
  // full Category documents.
  async getCategories(userId) {
    const custom = await this.categoryRepo.findAllForUser(userId);
    return { builtIn: EXPENSE_CATEGORIES, custom };
  }

  // Flat list of every valid category name for this user (built-in +
  // custom) — consumed by expense/rule validators, action.service.js's
  // budget-adjustment check, and gemini.strategy.js's classification prompt,
  // anywhere a static EXPENSE_CATEGORIES.includes() used to be the whole
  // check.
  async getAllCategoryNames(userId) {
    if (!userId) return EXPENSE_CATEGORIES;
    const custom = await this.categoryRepo.findAllForUser(userId);
    return [...EXPENSE_CATEGORIES, ...custom.map((c) => c.name)];
  }

  async isValidCategory(userId, name) {
    if (!name) return false;
    const names = await this.getAllCategoryNames(userId);
    return names.some((c) => c.toLowerCase() === name.trim().toLowerCase());
  }

  async createCategory(userId, name) {
    const trimmed = name.trim();
    if (isBuiltIn(trimmed)) {
      throw new ValidationError(`"${trimmed}" is already a built-in category.`, 'name');
    }
    try {
      return await this.categoryRepo.create(userId, { name: trimmed });
    } catch (err) {
      // A case-insensitive duplicate isn't a user error — return the
      // existing custom category, same idempotent posture as tag.service.js.
      if (err.code === MONGO_DUPLICATE_KEY_ERROR_CODE) {
        const existing = await this.categoryRepo.findByName(userId, trimmed);
        if (existing) return existing;
      }
      throw err;
    }
  }

  async deleteCategory(userId, id) {
    const deleted = await this.categoryRepo.deleteById(userId, id);
    if (!deleted) throw new NotFoundError('Category');
  }
}

const categoryService = new CategoryService();
module.exports = categoryService;
module.exports.CategoryService = CategoryService;
