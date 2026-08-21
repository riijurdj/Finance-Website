const { body, param } = require('express-validator');

const createCategoryRules = [
  body('name').isString().trim().notEmpty().withMessage('Category name is required')
    .isLength({ max: 50 }).withMessage('Category name too long'),
];

const categoryIdRules = [param('id').isMongoId().withMessage('Invalid category id')];

module.exports = { createCategoryRules, categoryIdRules };
