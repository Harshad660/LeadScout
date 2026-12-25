import { AppError } from '../utils/AppError.js';

export function validateRequest(schemas = {}) {
  return (req, _res, next) => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      next();
    } catch (err) {
      if (err?.issues) {
        const details = err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message
        }));
        return next(
          new AppError(
            details[0]?.message || 'Invalid request input',
            400,
            'VALIDATION_ERROR',
            details
          )
        );
      }
      return next(err);
    }
  };
}

