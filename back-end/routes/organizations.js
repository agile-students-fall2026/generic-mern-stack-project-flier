import express from 'express';
import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import Flyer from '../models/Flyer.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { notifyUsers } from '../utils/notify.js';

const router = express.Router();

function isOrganizationAdmin(organization, userId) {
  return organization.members.some((member) =>
    String(member.userId) === String(userId) && member.role === 'admin'
  );
}

router.post('/', requireAuth, async (req, res) => {
  const { name, email, description = '', logo = '' } = req.body ?? {};

  if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ success: false, message: 'Name and email are required.' });
  }

  try {
    const creator = await User.findById(req.userId);
    if (!creator) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }

    const organization = await Organization.create({
      name,
      email,
      description,
      logo,
      members: [{ userId: creator._id, role: 'admin' }],
    });

    // Some deployments may add an organization reference to User later.
    if (User.schema.path('organizations')) {
      await User.findByIdAndUpdate(creator._id, { $addToSet: { organizations: organization._id } });
    }

    return res.status(201).json({ success: true, organization });
  } catch (err) {
    console.error('POST /api/organizations failed:', err);
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.post('/:id/admin-requests', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
  }

  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    if (isOrganizationAdmin(organization, req.userId)) {
      return res.status(409).json({ success: false, message: 'You are already an admin of this organization.' });
    }
    if (!organization.members.some((member) => member.role === 'admin')) {
      return res.status(409).json({ success: false, message: 'This organization has no admin who can review requests.' });
    }

    const existingRequest = organization.adminRequests
      .filter((request) => String(request.userId) === String(req.userId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    if (existingRequest) {
      return res.status(200).json({ success: true, request: existingRequest });
    }

    organization.adminRequests.push({ userId: req.userId, status: 'pending' });
    await organization.save();
    const request = organization.adminRequests[organization.adminRequests.length - 1];
    const adminIds = organization.members
      .filter((member) => member.role === 'admin')
      .map((member) => member.userId);
    await notifyUsers(adminIds, {
      type: 'admin_request',
      title: 'Admin Access Requested',
      message: `A member requested admin access to ${organization.name}.`,
      organizationId: organization._id,
      adminRequestId: request._id,
    });
    return res.status(201).json({ success: true, request });
  } catch (err) {
    console.error('POST /api/organizations/:id/admin-requests failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.get('/:id/admin-requests', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
  }

  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    const admin = isOrganizationAdmin(organization, req.userId);
    const requests = admin
      ? organization.adminRequests.filter((request) => request.status === 'pending')
      : organization.adminRequests.filter((request) => String(request.userId) === String(req.userId));

    if (admin) {
      await organization.populate('adminRequests.userId', 'username');
    }

    return res.status(200).json({ success: true, requests });
  } catch (err) {
    console.error('GET /api/organizations/:id/admin-requests failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.patch('/:id/admin-requests/:requestId', requireAuth, async (req, res) => {
  const { id, requestId } = req.params;
  if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({ success: false, message: 'Invalid organization or request ID.' });
  }
  if (!['approved', 'rejected'].includes(req.body?.status)) {
    return res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
  }

  try {
    const organization = await Organization.findById(id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    if (!isOrganizationAdmin(organization, req.userId)) {
      return res.status(403).json({ success: false, message: 'Organization admin access is required.' });
    }

    const request = organization.adminRequests.id(requestId);
    if (!request || request.status !== 'pending') {
      return res.status(404).json({ success: false, message: 'Pending admin request not found.' });
    }

    if (req.body.status === 'approved') {
      const existingMember = organization.members.find((member) => String(member.userId) === String(request.userId));
      if (existingMember) {
        existingMember.role = 'admin';
      } else {
        organization.members.push({ userId: request.userId, role: 'admin' });
      }
    }
    request.status = req.body.status;
    request.resolvedBy = req.userId;
    request.resolvedAt = new Date();
    await organization.save();

    const approved = req.body.status === 'approved';
    try {
      await Notification.deleteMany({
        type: 'admin_request',
        organizationId: organization._id,
        adminRequestId: request._id,
      });
    } catch (err) {
      console.error('Could not clear resolved admin request notifications:', err);
    }
    await notifyUsers([request.userId], {
      type: 'admin_response',
      title: approved ? 'Admin Request Approved' : 'Admin Request Rejected',
      message: approved
        ? `You are now an admin of ${organization.name}.`
        : `Your request to become an admin of ${organization.name} was declined.`,
      organizationId: organization._id,
      adminRequestId: request._id,
    });

    return res.status(200).json({ success: true, status: request.status });
  } catch (err) {
    console.error('PATCH /api/organizations/:id/admin-requests/:requestId failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.patch('/:id', requireAuth, async (req, res) => {
  const { name, description, logo } = req.body ?? {};
  if (name === undefined && description === undefined && logo === undefined) {
    return res.status(400).json({ success: false, message: 'Provide an organization field to update.' });
  }
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return res.status(400).json({ success: false, message: 'A non-empty name is required.' });
  }
  if (description !== undefined && typeof description !== 'string') {
    return res.status(400).json({ success: false, message: 'Description must be a string.' });
  }
  // An empty string removes the logo so the app falls back to its placeholder.
  if (logo !== undefined && typeof logo !== 'string') {
    return res.status(400).json({ success: false, message: 'Logo must be a URL or path.' });
  }

  try {
    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    const membership = organization.members.find((member) => String(member.userId) === String(req.userId));
    if (membership?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access is required to update this organization.' });
    }

    if (name !== undefined) organization.name = name.trim();
    if (description !== undefined) organization.description = description;
    if (logo !== undefined) organization.logo = logo.trim();
    await organization.save();
    return res.status(200).json({ success: true, organization });
  } catch (err) {
    console.error('PATCH /api/organizations/:id failed:', err);
    if (err.name === 'CastError') {
      return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid organization ID.' });
  }

  try {
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account no longer exists.' });
    }
    if (user.accountType !== 'club') {
      return res.status(403).json({ success: false, message: 'An organization account is required to delete an organization.' });
    }

    const organization = await Organization.findById(req.params.id);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }
    if (!isOrganizationAdmin(organization, req.userId)) {
      return res.status(403).json({ success: false, message: 'Admin access is required to delete this organization.' });
    }

    // Remove everything that points at the organization or its flyers so nothing dangles.
    const flyerIds = (await Flyer.find({ organizationId: organization._id }).select('_id')).map((flyer) => flyer._id);
    await Notification.deleteMany({
      $or: [{ organizationId: organization._id }, { flyerId: { $in: flyerIds } }],
    });
    await User.updateMany(
      { $or: [{ favoriteOrganizationIds: organization._id }, { savedFlyerIds: { $in: flyerIds } }] },
      { $pull: { favoriteOrganizationIds: organization._id, savedFlyerIds: { $in: flyerIds } } }
    );
    await Flyer.deleteMany({ organizationId: organization._id });
    await Organization.deleteOne({ _id: organization._id });

    return res.status(200).json({ success: true, message: 'Organization deleted successfully.' });
  } catch (err) {
    console.error('DELETE /api/organizations/:id failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
