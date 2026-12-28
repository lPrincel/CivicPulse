const { rateLimit } = require('express-rate-limit');
const AppError = require('../utils/AppError');

const createLimiter = ({ windowMs, max, code, message, skip }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (req, res, next) => {
      next(new AppError(429, message, { code }));
    }
  });

const skipInTest = () => process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true';

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 200,
  code: 'RATE_LIMIT_EXCEEDED',
  message: 'Too many requests. Please try again later.',
  skip: skipInTest
});

const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  code: 'AUTH_RATE_LIMIT_EXCEEDED',
  message: 'Too many authentication attempts. Please wait 15 minutes before retrying.',
  skip: skipInTest
});

const aiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  code: 'AI_RATE_LIMIT_EXCEEDED',
  message: 'Too many triage or report requests. Please slow down and try again shortly.',
  skip: skipInTest
});

module.exports = {
  apiLimiter,
  authLimiter,
  aiLimiter,
  createLimiter
};
