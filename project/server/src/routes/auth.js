import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  clearAuthCookie,
  optionalAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';

const router = Router();

const DEMO_ACCOUNTS = ['danyal', 'murshad', 'manahil', 'ayesha', 'admin'];
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8dP4f7q0v8uQ7jZ0k1b1xX5pL8yE2K';

/**
 * GET /api/auth/me
 */
router.get('/me', optionalAuth, (req, res) => {
  if (!req.user) {
    return res.json({ authenticated: false, user: null });
  }
  return res.json({ authenticated: true, user: req.user.toJSON() });
});

/**
 * POST /api/auth/register
 */
router.post('/register', async (req, res, next) => {
  try {
    const {
      username = '',
      displayName = '',
      email = '',
      password = '',
      university = 'NUST SEECS',
      graduationYear = 2028,
    } = req.body || {};

    const errors = {};
    const cleanUsername = String(username).trim().toLowerCase();
    const cleanDisplayName = String(displayName).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (cleanUsername.length < 3 || cleanUsername.length > 30 || !/^[a-z0-9_]+$/.test(cleanUsername)) {
      errors.username = 'Username must be 3-30 lowercase letters, numbers, or underscores.';
    }
    if (cleanDisplayName.length < 2 || cleanDisplayName.length > 60) {
      errors.displayName = 'Display name must be between 2 and 60 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Please provide a valid email address.';
    }
    if (rawPassword.length < 8 || Buffer.byteLength(rawPassword, 'utf8') > 72) {
      errors.password = 'Password must be between 8 and 72 characters.';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(422).json({ error: 'Please fix the validation errors.', errors });
    }

    const existing = await User.findOne({
      $or: [{ username: cleanUsername }, { email: cleanEmail }],
    });
    if (existing) {
      const dupField = existing.username === cleanUsername ? 'username' : 'email';
      const label = dupField === 'username' ? 'Username' : 'Email address';
      return res.status(409).json({
        error: `${label} is already registered.`,
        errors: { [dupField]: `${label} is already registered.` },
      });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const user = await User.create({
      username: cleanUsername,
      displayName: cleanDisplayName,
      email: cleanEmail,
      passwordHash,
      role: 'student', // Self-registration always assigns student role
      university: String(university || 'NUST SEECS').trim().slice(0, 80),
      graduationYear: Number(graduationYear) || 2028,
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res, next) => {
  try {
    const { identifier = '', username = '', password = '' } = req.body || {};
    const loginId = String(identifier || username).trim().toLowerCase();
    const rawPassword = String(password);

    if (!loginId || !rawPassword) {
      return res.status(400).json({ error: 'Username/email and password are required.' });
    }

    const user = await User.findOne({
      $or: [{ username: loginId }, { email: loginId }],
    }).select('+passwordHash');

    const hashToCompare = user ? user.passwordHash : DUMMY_HASH;
    const isValid = await bcrypt.compare(rawPassword, hashToCompare);

    if (!user || !isValid) {
      return res.status(401).json({ error: 'Invalid username/email or password.' });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: `Welcome back, ${user.displayName}.`,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/demo
 * One-click demo sign-in for evaluator convenience (restricted to allow-listed accounts).
 */
router.post('/demo', async (req, res, next) => {
  try {
    const demoEnabled =
      process.env.ENABLE_DEMO_LOGIN === 'true' || process.env.NODE_ENV === 'test';
    if (!demoEnabled) {
      return res.status(404).json({ error: 'Demo authentication is disabled in this environment.' });
    }
    const target = String(req.body?.account || '').trim().toLowerCase();
    if (!DEMO_ACCOUNTS.includes(target)) {
      return res.status(403).json({ error: 'Requested account is not enabled for demo sign-in.' });
    }

    const user = await User.findOne({ username: target });
    if (!user) {
      return res.status(404).json({ error: 'Demo account not found. Please run the seed script.' });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: `Signed in as ${user.displayName} (${user.role}).`,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.json({ message: 'Signed out successfully.' });
});

export default router;
