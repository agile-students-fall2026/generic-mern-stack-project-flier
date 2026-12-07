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
import mongoose from 'mongoose';
import User from './models/User.js';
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
const organizations = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'organizations.json'), 'utf8')
);

const users = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'users.json'), 'utf8'));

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

function findOrganization(id) {
  return organizations.find(o => String(o.id) === String(id));
}

function findUser(id) {
  return users.find(user => String(user.id) === String(id));
}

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

app.get('/api/users/:userId/favorites', (req, res) => {
  try {
    const { userId } = req.params;

    // TODO: Replace in Sprint 3 with proper database query
    const user = findUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: `User #${userId} not found.` });
    }

    const favoriteOrganizationIds = user.favoriteOrganizationIds;
    const favoriteOrganizations = favoriteOrganizationIds.map(findOrganization).filter(Boolean);

    return res.status(200).json({
      success: true,
      favoriteOrganizationIds,
      organizations: favoriteOrganizations,
    });
  } catch (err) {
    console.error('GET /api/users/:userId/favorites failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

app.post('/api/users/:userId/favorites/:orgId', (req, res) => {
  try {
    const { userId, orgId } = req.params;

    // TODO: Replace in Sprint 3 with proper database query
    const user = findUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: `User #${userId} not found.` });
    }

    const organization = findOrganization(orgId);
    if (!organization) {
      return res.status(404).json({ success: false, message: `Organization #${orgId} not found.` });
    }

    const favoriteOrganizationId = String(orgId);
    if (!user.favoriteOrganizationIds.some(id => String(id) === favoriteOrganizationId)) {
      user.favoriteOrganizationIds.push(favoriteOrganizationId);
    }

    return res
      .status(200)
      .json({ success: true, favoriteOrganizationIds: user.favoriteOrganizationIds });
  } catch (err) {
    console.error('POST /api/users/:userId/favorites/:orgId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

app.delete('/api/users/:userId/favorites/:orgId', (req, res) => {
  try {
    const { userId, orgId } = req.params;

    // TODO: Replace in Sprint 3 with proper database query
    const user = findUser(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: `User #${userId} not found.` });
    }

    user.favoriteOrganizationIds = user.favoriteOrganizationIds.filter(
      id => String(id) !== String(orgId)
    );

    return res
      .status(200)
      .json({ success: true, favoriteOrganizationIds: user.favoriteOrganizationIds });
  } catch (err) {
    console.error('DELETE /api/users/:userId/favorites/:orgId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default app;
