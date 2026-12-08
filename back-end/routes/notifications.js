import express from 'express';
import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/requireAuth.js';

// Notifications belong to the signed-in user, so every route needs a valid token
// and only ever reads or changes that user's own notifications.
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.userId }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      notifications,
      unreadCount: notifications.filter(notification => !notification.read).length,
    });
  } catch (err) {
    console.error('GET /api/notifications failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.patch('/:id/read', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
  }
  try {
    // Matching on userId too means another user's notification looks "not found".
    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId: req.userId },
      { read: true },
      { returnDocument: 'after' }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    return res.status(200).json({ success: true, notification });
  } catch (err) {
    console.error('PATCH /api/notifications/:id/read failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

// "Clear All" on the Notifications page.
router.delete('/', async (req, res) => {
  try {
    const { deletedCount } = await Notification.deleteMany({ userId: req.userId });
    return res.status(200).json({ success: true, deletedCount });
  } catch (err) {
    console.error('DELETE /api/notifications failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
