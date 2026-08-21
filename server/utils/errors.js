const { ERROR_CODES } = require('../config/constants');

class AppError extends Error {
  constructor(message, statusCode, code, field = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.field = field;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message, field = null) {
    super(message, 400, ERROR_CODES.VALIDATION_ERROR, field);
  }
}

class AuthError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, ERROR_CODES.AUTH_ERROR);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403, ERROR_CODES.FORBIDDEN);
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, ERROR_CODES.NOT_FOUND);
  }
}

class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded') {
    super(message, 429, ERROR_CODES.TOO_MANY_REQUESTS);
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = 'This service is temporarily unavailable. Please try again shortly.') {
    super(message, 503, ERROR_CODES.SERVICE_UNAVAILABLE);
  }
}

module.exports = {
  AppError, ValidationError, AuthError, ForbiddenError, NotFoundError, RateLimitError, ServiceUnavailableError,
};
