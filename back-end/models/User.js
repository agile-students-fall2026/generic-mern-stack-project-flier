import mongoose from 'mongoose';
import toJSONOptions from './toJSONOptions.js';

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    profilePicture: { type: String, default: '' },
    password: { type: String, required: true },
    accountType: { type: String, enum: ['student', 'club'], default: 'student' },
    favoriteOrganizationIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Organization' }],
    savedFlyerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Flyer' }],
  },
  { timestamps: true, toJSON: toJSONOptions }
);

export default mongoose.model('User', userSchema);
