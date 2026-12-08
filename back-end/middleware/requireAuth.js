import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Verifies "Authorization: Bearer <jwt>" and puts the token's user ID on req.userId.
export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  let userId;
  try {
    userId = jwt.verify(token, process.env.JWT_SECRET).sub;
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }

  try {
    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    req.userId = userId;
    return next();
  } catch {
    return res.status(500).json({ success: false, message: 'Could not verify your account.' });
  }
}
