const User = require('../models/User');
const AppError = require('../utils/AppError');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1].trim()) {
    throw new AppError(401, 'Malformed Authorization header. Expected Bearer <token>.', {
      code: 'INVALID_AUTH_HEADER'
    });
  }

  return parts[1].trim();
};

const loadUserFromToken = async (token) => {
  const decoded = User.verifyToken(token);
  if (!decoded?.sub) {
    throw new AppError(401, 'Invalid authentication token payload.', {
      code: 'INVALID_TOKEN'
    });
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new AppError(401, 'User account no longer exists.', {
      code: 'USER_NOT_FOUND'
    });
  }

  return user;
};

/**
 * Require a valid JWT and load the live user record from MongoDB.
 */
const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, 'Authentication token is required.', {
        code: 'AUTH_REQUIRED'
      });
    }

    req.user = await loadUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Attach req.user when a valid Bearer token is present.
 * Allows anonymous access if no Authorization header is sent,
 * but rejects malformed/expired/invalid tokens with 401.
 */
const optionalAuthenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }

    req.user = await loadUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
};

/**
 * Enforce strict role-based access control using the live DB user role.
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(
      new AppError(401, 'Authentication required.', {
        code: 'AUTH_REQUIRED'
      })
    );
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError(403, 'You do not have permission to perform this action.', {
        code: 'FORBIDDEN'
      })
    );
  }

  return next();
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize
};
