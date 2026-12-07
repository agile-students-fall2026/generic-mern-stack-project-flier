import express from 'express';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

router.post('/', requireAuth, async (req, res) => {
  const { name, email, description = '', logo = '' } = req.body ?? {};

  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ success: false, message: 'Name and email are required.' });
  }

  try {
    const creator = await User.findById(req.userId);
    if (!creator) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }

    const organization = await Organization.create({
      name,
      email,
      description,
      logo,
      members: [{ userId: creator._id, role: 'admin' }],
    });

    // Some deployments may add an organization reference to User later.
    if (User.schema.path('organizations')) {
      await User.findByIdAndUpdate(creator._id, { $addToSet: { organizations: organization._id } });
    }

    return res.status(201).json({ success: true, organization });
  } catch (err) {
    console.error('POST /api/organizations failed:', err);
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
