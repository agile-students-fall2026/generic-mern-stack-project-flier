import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import morgan from 'morgan';
import cors from 'cors';
import dotenv from 'dotenv';
import uploadRoutes from './routes/uploads.js';
import flyerRoutes from './routes/flyers.js';
import organizationRoutes from './routes/organizations.js';
import authRoutes from './routes/auth.js';
import notificationRoutes from './routes/notifications.js';
import favoriteRoutes from './routes/favorites.js';
import mongoose from 'mongoose';
import Organization from './models/Organization.js';

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ silent: true });

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB Atlas'))
  .catch(err => console.error('MongoDB connection error:', err));

// load mock JSON data
const flyers = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'flyers.json'), 'utf8'));

app.use(cors());
app.use(morgan('dev'));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/static', express.static(path.join(__dirname, 'public')));

// flyer image uploads (Multer)
app.use('/api/uploads', uploadRoutes);
app.use('/api/flyers', flyerRoutes);
app.use('/api/organizations', organizationRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/favorites', favoriteRoutes);

app.get('/', (req, res) => {
  res.send('Flier backend is running!');
});

app.post('/api/users/saved-flyers/:id', (req, res) => {
  const flyerId = req.params.id;

  const flyer = flyers.find(f => String(f.id) === String(flyerId));

  if (!flyer) {
    return res.status(404).json({
      status: 'error',
      message: `Flyer #${flyerId} not found`,
    });
  }

  const responseData = {
    status: 'success',
    message: `Flyer #${flyerId} has been saved to user's saved flyers.`,
    savedFlyerId: flyerId,
    flyer,
  };

  res.status(201).json(responseData);
});

app.get('/api/organizations', async (req, res) => {
  try {
    const organizations = await Organization.find();
    return res.status(200).json({ success: true, organizations });
  } catch (err) {
    console.error('GET /api/organizations failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

app.get('/api/organizations/:id', async (req, res) => {
  try {
    const orgId = req.params.id;
    const organization = await Organization.findById(orgId);

    if (!organization) {
      return res.status(404).json({ success: false, message: `Organization #${orgId} not found.` });
    }

    return res.status(200).json({ success: true, organization });
  } catch (err) {
    console.error('GET /api/organizations/:id failed:', err);
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default app;
