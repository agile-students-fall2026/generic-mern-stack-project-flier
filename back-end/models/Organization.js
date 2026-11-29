import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  category: { type: String, default: '' },
  logo: { type: String, default: '' },
  flyers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Flyer' }]
}, { timestamps: true });

export default mongoose.model('Organization', organizationSchema);