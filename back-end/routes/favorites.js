import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate('favoriteOrganizationIds');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    const organizations = user.favoriteOrganizationIds;
    return res.status(200).json({
      success: true,
      favoriteOrganizationIds: organizations.map((organization) => String(organization._id)),
      organizations,
    });
  } catch (err) {
    console.error('GET /api/favorites failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.post('/:orgId', async (req, res) => {
  const { orgId } = req.params;
  if (!mongoose.isValidObjectId(orgId)) {
    return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
  }
  try {
    const [user, organization] = await Promise.all([
      User.findById(req.userId),
      Organization.findById(orgId),
    ]);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    await User.updateOne({ _id: user._id }, { $addToSet: { favoriteOrganizationIds: organization._id } });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('POST /api/favorites/:orgId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.delete('/:orgId', async (req, res) => {
  const { orgId } = req.params;
  if (!mongoose.isValidObjectId(orgId)) {
    return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
  }
  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    await User.updateOne({ _id: user._id }, { $pull: { favoriteOrganizationIds: orgId } });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('DELETE /api/favorites/:orgId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
