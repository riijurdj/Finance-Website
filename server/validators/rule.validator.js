const { body, param } = require('express-validator');
const categoryService = require('../services/category.service');

// See expense.validator.js's isValidCategory for why this can't be a static
// isIn() list — category is user-extensible.
const isValidCategory = (value, { req }) => {
  if (value === undefined) return true;
  return categoryService.isValidCategory(req.user._id, value).then((ok) => {
    if (!ok) throw new Error('Invalid category');
  });
};

const addRuleRules = [
  body('whenText').isString().trim().notEmpty().withMessage('When condition is required').isLength({ max: 100 }),
  body('thenCategory').notEmpty().withMessage('Category is required').bail().custom(isValidCategory),
  body('thenTag').optional().isString().trim().isLength({ max: 30 }),
  body('enabled').optional().isBoolean(),
];

const updateRuleRules = [
  param('id').isMongoId().withMessage('Invalid rule id'),
  body('whenText').optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body('thenCategory').optional().custom(isValidCategory),
  body('thenTag').optional({ nullable: true }).isString().trim().isLength({ max: 30 }),
  body('enabled').optional().isBoolean(),
];

const ruleIdRules = [param('id').isMongoId().withMessage('Invalid rule id')];

module.exports = { addRuleRules, updateRuleRules, ruleIdRules };
