import crypto from 'crypto';
import env from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function issueCsrfToken(res) {
  const token = crypto.randomBytes(24).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.cookieSecure,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
  return token;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Only enforce double-submit CSRF when cookie-based auth is present
  if (!req.cookies?.leadscout_token) {
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return next(
      new AppError('Invalid or missing CSRF token', 403, 'CSRF_VALIDATION_FAILED')
    );
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(cookieToken, 'utf8'),
    Buffer.from(headerToken, 'utf8')
  );

  if (!valid) {
    return next(
      new AppError('Invalid CSRF token', 403, 'CSRF_VALIDATION_FAILED')
    );
  }

  return next();
}

