const express = require('express');
const categoryController = require('../controllers/category.controller');
const auth = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { createCategoryRules, categoryIdRules } = require('../validators/category.validator');

const router = express.Router();

router.use(auth); // every category route requires a logged-in user

/** GET /api/v1/categories — { builtIn, custom } */
router.get('/', categoryController.getCategories);

/** POST /api/v1/categories { name } — add a custom category */
router.post('/', createCategoryRules, validate, categoryController.createCategory);

/** DELETE /api/v1/categories/:id — remove a custom category (built-ins can't be targeted, no _id) */
router.delete('/:id', categoryIdRules, validate, categoryController.deleteCategory);

module.exports = router;
