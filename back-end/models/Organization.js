import mongoose from 'mongoose';
import toJSONOptions from './toJSONOptions.js';

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    logo: { type: String, default: '' },
    description: { type: String, default: '' },
    email: { type: String, required: true, lowercase: true, trim: true },
    members: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        role: { type: String, enum: ['admin', 'viewer'], default: 'viewer' },
      },
    ],
    flyers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Flyer' }],
  },
  { timestamps: true, toJSON: toJSONOptions }
);

export default mongoose.model('Organization', organizationSchema);
