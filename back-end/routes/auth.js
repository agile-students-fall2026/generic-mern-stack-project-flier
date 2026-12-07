import express from 'express';
import { body, matchedData } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { validate } from '../middleware/validate.js';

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

router.post('/register', registerValidation, validate, async (req, res) => {
  const { username, email, password } = matchedData(req);

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      return res
        .status(409)
        .json({ success: false, message: 'An account with that email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({ username, email, password: hashedPassword });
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

export default router;
