import mongoose from 'mongoose';
import toJSONOptions from './toJSONOptions.js';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    read: { type: Boolean, default: false },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
    flyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flyer' },
  },
  { timestamps: true, toJSON: toJSONOptions } // automatically provides createdAt
);

export default mongoose.model('Notification', notificationSchema);
