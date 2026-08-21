const { param } = require('express-validator');

const documentIdRules = [param('id').isMongoId().withMessage('Invalid document id')];

module.exports = { documentIdRules };
