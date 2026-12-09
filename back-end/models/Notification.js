import mongoose from 'mongoose';
import toJSONOptions from './toJSONOptions.js';

// What a notification is about, so the front-end can show the right card and actions.
// general: anything else, flyer: a followed club posted a flyer,
// admin_request: someone asked to be a club admin, admin_response: that request was answered.
export const NOTIFICATION_TYPES = ['general', 'flyer', 'admin_request', 'admin_response'];

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: 'general' },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    read: { type: Boolean, default: false },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
    flyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flyer' },
    adminRequestId: { type: mongoose.Schema.Types.ObjectId },
  },
  { timestamps: true, toJSON: toJSONOptions } // automatically provides createdAt
);

export default mongoose.model('Notification', notificationSchema);
