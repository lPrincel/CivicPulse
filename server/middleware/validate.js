const AppError = require('../utils/AppError');

const formatZodIssues = (issues = []) =>
  issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'root',
    message: issue.message
  }));

/**
 * Validate req.params, req.query, and req.body with Zod schemas.
 * Stores parsed output on req.validated (Express 5 makes req.query getter-only).
 */
const validate = ({ params, query, body } = {}) => (req, res, next) => {
  const validated = {};
  const details = [];

  if (params) {
    const result = params.safeParse(req.params);
    if (!result.success) {
      details.push(...formatZodIssues(result.error.issues));
    } else {
      validated.params = result.data;
    }
  }

  if (query) {
    const result = query.safeParse(req.query);
    if (!result.success) {
      details.push(...formatZodIssues(result.error.issues));
    } else {
      validated.query = result.data;
    }
  }

  if (body) {
    const result = body.safeParse(req.body ?? {});
    if (!result.success) {
      details.push(...formatZodIssues(result.error.issues));
    } else {
      validated.body = result.data;
    }
  }

  if (details.length > 0) {
    return next(
      new AppError(400, 'Request validation failed.', {
        code: 'VALIDATION_ERROR',
        details
      })
    );
  }

  req.validated = { ...(req.validated || {}), ...validated };
  return next();
};

module.exports = validate;
