import bcrypt from 'bcrypt';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  clearAuthCookie,
  setAuthCookie,
  signAuthToken
} from '../middleware/authMiddleware.js';
import { issueCsrfToken } from '../middleware/csrfMiddleware.js';

const SALT_ROUNDS = 12;

export const getCsrf = (req, res) => {
  const token = issueCsrfToken(res);
  res.json({ success: true, data: { csrfToken: token } });
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });

  const token = signAuthToken(user);
  setAuthCookie(res, token);
  issueCsrfToken(res);

  res.status(201).json({
    success: true,
    data: {
      user: user.toSafeJSON()
    }
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken(user);
  setAuthCookie(res, token);
  issueCsrfToken(res);

  res.json({
    success: true,
    data: {
      user: user.toSafeJSON()
    }
  });
});

export const logout = (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true, message: 'Logged out successfully' });
};

export const getMe = asyncHandler(async (req, res) => {
  issueCsrfToken(res);
  res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON()
    }
  });
});

export const updateProfilePreferences = asyncHandler(async (req, res) => {
  const { name, preferences } = req.body;

  if (name !== undefined) {
    req.user.name = name;
  }
  if (preferences) {
    req.user.preferences = {
      ...req.user.preferences?.toObject?.(),
      ...preferences
    };
  }

  await req.user.save();

  res.json({
    success: true,
    data: {
      user: req.user.toSafeJSON()
    }
  });
});

