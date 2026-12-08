import express from 'express';
import { body, matchedData } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

const SALT_ROUNDS = 10;
const DEFAULT_JWT_EXPIRES_IN = '7d';

// Read env vars at call time: dotenv.config() runs in app.js after imports are evaluated.
export function signToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return jwt.sign({ sub: String(user._id ?? user.id), email: user.email }, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_JWT_EXPIRES_IN,
  });
}

const registerValidation = [
  body('accountType')
    .optional()
    .isIn(['student', 'club'])
    .withMessage('Account type must be student or club.'),
  body('organizationName')
    .if(body('accountType').equals('club'))
    .isString()
    .withMessage('Organization name must be a string.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Organization name is required.'),
  body('organizationDescription')
    .optional()
    .isString()
    .withMessage('Organization description must be a string.'),
  body('username')
    .isString()
    .withMessage('Username must be a string.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Username is required.'),
  body('email')
    .isString()
    .withMessage('Email must be a string.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email is required.')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isString()
    .withMessage('Password must be a string.')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters.'),
];

const loginValidation = [
  body('email')
    .isString()
    .withMessage('Email must be a string.')
    .bail()
    .trim()
    .isEmail()
    .withMessage('A valid email is required.')
    .normalizeEmail({ gmail_remove_dots: false }),
  // No length rule here: login only checks the password against the stored hash.
  body('password')
    .isString()
    .withMessage('Password must be a string.')
    .bail()
    .notEmpty()
    .withMessage('Password is required.'),
];

router.post('/register', registerValidation, validate, async (req, res) => {
  const { username, email, password } = matchedData(req);
  const accountType = req.body.accountType || 'student';
  const organizationName = typeof req.body.organizationName === 'string' ? req.body.organizationName.trim() : '';
  const organizationDescription = typeof req.body.organizationDescription === 'string'
    ? req.body.organizationDescription.trim()
    : '';

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      return res
        .status(409)
        .json({ success: false, message: 'An account with that email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ username, email, password: hashedPassword, accountType });
    if (accountType === 'club') {
      try {
        await Organization.create({
          name: organizationName,
          email,
          description: organizationDescription,
          members: [{ userId: user._id, role: 'admin' }],
        });
      } catch (organizationError) {
        await User.deleteOne({ _id: user._id });
        throw organizationError;
      }
    }
    const token = signToken(user);

    return res.status(201).json({ success: true, token, user });
  } catch (err) {
    console.error('POST /api/auth/register failed:', err);
    // Unique index race: two requests registering the same email at once.
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ success: false, message: 'An account with that email already exists.' });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.post('/login', loginValidation, validate, async (req, res) => {
  const { email, password } = matchedData(req);

  try {
    const user = await User.findOne({ email });
    // Same response for unknown email and wrong password so emails can't be enumerated.
    const passwordMatches = user ? await bcrypt.compare(password, user.password) : false;
    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken(user);

    return res.status(200).json({ success: true, token, user });
  } catch (err) {
    console.error('POST /api/auth/login failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }

    return res.status(200).json({ success: true, user });
  } catch (err) {
    console.error('GET /api/auth/me failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
