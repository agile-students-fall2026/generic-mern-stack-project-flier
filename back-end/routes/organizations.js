import express from 'express';
import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import User from '../models/User.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { name, email, description = '', logo = '', creatorUserId } = req.body ?? {};

  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ success: false, message: 'Name and email are required.' });
  }

  try {
    const members = [];
    let creator = null;

    if (creatorUserId) {
      if (!mongoose.isValidObjectId(creatorUserId)) {
        return res.status(400).json({ success: false, message: 'Invalid creator user ID.' });
      }
      creator = await User.findById(creatorUserId);
      if (!creator) {
        return res.status(400).json({ success: false, message: 'Creator user not found.' });
      }
      members.push({ userId: creator._id, role: 'admin' });
    }

    const organization = await Organization.create({ name, email, description, logo, members });

    // Some deployments may add an organization reference to User later.
    if (creator && User.schema.path('organizations')) {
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
