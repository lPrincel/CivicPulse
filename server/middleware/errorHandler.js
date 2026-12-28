const AppError = require('../utils/AppError');

const notFoundHandler = (req, res, next) => {
  next(
    new AppError(404, `Route not found: ${req.method} ${req.path}`, {
      code: 'NOT_FOUND'
    })
  );
};

const normalizeError = (err) => {
  if (err instanceof AppError) {
    return err;
  }

  // Malformed JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new AppError(400, 'Malformed JSON payload.', { code: 'INVALID_JSON' });
  }

  // Request body exceeded express.json limit
  if (err.type === 'entity.too.large') {
    return new AppError(413, 'Request payload exceeds the maximum allowed size.', {
      code: 'PAYLOAD_TOO_LARGE'
    });
  }

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return new AppError(400, `Invalid value for ${err.path}.`, {
      code: 'INVALID_ID'
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message
    }));
    return new AppError(400, 'Database validation failed.', {
      code: 'VALIDATION_ERROR',
      details
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    const fieldName = fields[0] || 'resource';
    return new AppError(409, `A record with that ${fieldName} already exists.`, {
      code: 'DUPLICATE_KEY',
      details: [{ field: fieldName, message: 'Value must be unique.' }]
    });
  }

  // JWT errors
  if (err.name === 'TokenExpiredError') {
    return new AppError(401, 'Authentication token has expired.', {
      code: 'TOKEN_EXPIRED'
    });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return new AppError(401, 'Invalid authentication token.', {
      code: 'INVALID_TOKEN'
    });
  }

  return null;
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const operationalError = normalizeError(err);

  if (operationalError) {
    const body = {
      success: false,
      code: operationalError.code,
      error: operationalError.message
    };
    if (operationalError.details) {
      body.details = operationalError.details;
    }
    return res.status(operationalError.statusCode).json(body);
  }

  const isProd = process.env.NODE_ENV === 'production';
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[Unhandled Error] ${req.method} ${req.path}`, err.stack || err.message);
  }

  return res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    error: isProd ? 'An unexpected error occurred.' : (err.message || 'Internal Server Error')
  });
};

module.exports = {
  notFoundHandler,
  errorHandler
};
