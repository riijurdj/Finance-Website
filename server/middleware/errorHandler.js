const { AppError } = require('../utils/errors');
const { ERROR_CODES } = require('../config/constants');
const logger = require('../utils/logger');

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        field: err.field || undefined,
        statusCode: err.statusCode,
      },
    });
  }

  logger.error('Unhandled error', { message: err.message, stack: err.stack });

  const isProd = process.env.NODE_ENV === 'production';
  return res.status(500).json({
    success: false,
    error: {
      code: ERROR_CODES.INTERNAL_ERROR,
      message: isProd ? 'Something went wrong' : err.message,
      statusCode: 500,
    },
  });
}

module.exports = errorHandler;
