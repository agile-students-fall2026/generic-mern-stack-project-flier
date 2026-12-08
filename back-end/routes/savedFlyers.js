import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Flyer from '../models/Flyer.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { toFlyerResponse } from './flyers.js';

// Saved flyers belong to the signed-in user, so every route needs a valid token.
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate({
      path: 'savedFlyerIds',
      populate: { path: 'organizationId', select: 'name' },
    });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    const flyers = user.savedFlyerIds;
    return res.status(200).json({
      success: true,
      savedFlyerIds: flyers.map(flyer => String(flyer._id)),
      flyers: flyers.map(toFlyerResponse),
    });
  } catch (err) {
    console.error('GET /api/saved-flyers failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.post('/:flyerId', async (req, res) => {
  const { flyerId } = req.params;
  if (!mongoose.isValidObjectId(flyerId)) {
    return res.status(400).json({ success: false, message: 'Invalid flyer ID.' });
  }
  try {
    const [user, flyer] = await Promise.all([User.findById(req.userId), Flyer.findById(flyerId)]);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    if (!flyer) {
      return res.status(404).json({ success: false, message: 'Flyer not found.' });
    }
    await User.updateOne({ _id: user._id }, { $addToSet: { savedFlyerIds: flyer._id } });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('POST /api/saved-flyers/:flyerId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.delete('/:flyerId', async (req, res) => {
  const { flyerId } = req.params;
  if (!mongoose.isValidObjectId(flyerId)) {
    return res.status(400).json({ success: false, message: 'Invalid flyer ID.' });
  }
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    await User.updateOne({ _id: user._id }, { $pull: { savedFlyerIds: flyerId } });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('DELETE /api/saved-flyers/:flyerId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
