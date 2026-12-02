import mongoose from 'mongoose';
import toJSONOptions from './toJSONOptions.js';

const flyerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    categories: { type: [String], required: true },
    starts_at: { type: Date, required: true },
    location: { type: String, required: true, trim: true },
    image: { type: String, default: '' },
    organizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
    description: { type: String, required: true },
  },
  { timestamps: true, toJSON: toJSONOptions }
);

export default mongoose.model('Flyer', flyerSchema);
