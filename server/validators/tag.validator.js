const { body, param } = require('express-validator');

const createTagRules = [
  body('name').isString().trim().notEmpty().withMessage('Tag name is required').isLength({ max: 30 }).withMessage('Tag name too long'),
];

const tagIdRules = [param('id').isMongoId().withMessage('Invalid tag id')];

module.exports = { createTagRules, tagIdRules };
