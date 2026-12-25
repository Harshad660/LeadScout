import { Router } from 'express';
import {
  getCsrf,
  getMe,
  login,
  logout,
  register,
  updateProfilePreferences
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  loginSchema,
  registerSchema,
  updatePreferencesSchema
} from '../validators/authValidators.js';

const router = Router();

router.get('/csrf', getCsrf);
router.post('/register', authRateLimiter, validateRequest({ body: registerSchema }), register);
router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch(
  '/preferences',
  authenticate,
  validateRequest({ body: updatePreferencesSchema }),
  updateProfilePreferences
);

export default router;

