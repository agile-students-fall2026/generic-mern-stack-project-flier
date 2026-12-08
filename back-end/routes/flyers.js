import express from 'express';
import { body, matchedData, param, query, validationResult } from 'express-validator';
import Flyer from '../models/Flyer.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { notifyUsers } from '../utils/notify.js';

const router = express.Router();

export function toFlyerResponse(doc) {
  const flyer = doc.toJSON();
  const organization = doc.organizationId;
  const organizationId = doc.populated('organizationId');

  return {
    ...flyer,
    organizationId: String(organizationId ?? organization?.id ?? organization ?? ''),
    organizationName: organization?.name ?? null,
  };
}

// Treat the search text as plain text, so characters like "." or "(" don't act as regex syntax.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function requiredString(field) {
  return body(field)
    .isString()
    .withMessage(`${field} must be a string.`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(`${field} is required.`);
}

function optionalString(field) {
  return body(field)
    .optional()
    .isString()
    .withMessage(`${field} must be a string.`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(`${field} is required.`);
}

// Tell everyone who favorited the club about its new flyer, except the admin who posted it.
// The flyer is already saved, so a failure here is logged instead of failing the request.
async function notifyFollowers(organization, flyer, posterId) {
  try {
    const followers = await User.find({
      favoriteOrganizationIds: organization._id,
      _id: { $ne: posterId },
    }).select('_id');
    await notifyUsers(
      followers.map(follower => follower._id),
      {
        type: 'flyer',
        title: 'New Flyer Posted',
        message: `${organization.name} posted ${flyer.title}.`,
        organizationId: organization._id,
        flyerId: flyer._id,
      }
    );
  } catch (err) {
    console.error('Notifying followers of a new flyer failed:', err);
  }
}

async function findMembership(organizationId, userId) {
  const organization = await Organization.findById(organizationId).select('members');
  return organization?.members.find((member) => String(member.userId) === String(userId)) ?? null;
}

router.post(
  '/',
  requireAuth,
  requiredString('title'),
  requiredString('location'),
  requiredString('description'),
  body('categories').isArray({ min: 1 }).withMessage('categories must be a non-empty array.'),
  body('categories.*')
    .isString()
    .withMessage('categories must contain non-empty strings.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('categories must contain non-empty strings.'),
  body('starts_at')
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('starts_at must be a valid date.'),
  requiredString('image'),
  body('organizationId').isMongoId().withMessage('organizationId must be a valid ID.'),
  validate,
  async (req, res) => {
    try {
      const fields = matchedData(req, { locations: ['body'] });
      const organization = await Organization.findById(fields.organizationId);
      if (!organization) {
        return res.status(404).json({ success: false, message: 'Organization not found.' });
      }
      const membership = organization.members.find((member) => String(member.userId) === String(req.userId));
      if (membership?.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Organization admin access is required to post flyers.' });
      }

      const flyer = await Flyer.create(fields);
      await Organization.updateOne({ _id: organization._id }, { $addToSet: { flyers: flyer._id } });
      await flyer.populate('organizationId', 'name');
      await notifyFollowers(organization, flyer, req.userId);

      return res.status(201).json({ success: true, flyer: toFlyerResponse(flyer) });
    } catch (err) {
      console.error('POST /api/flyers failed:', err);
      return res.status(500).json({ success: false, message: 'Something went wrong.' });
    }
  }
);

router.get(
  '/',
  query('category').optional().isString().withMessage('category must be a single string.'),
  query('search').optional().isString().withMessage('search must be a single string.'),
  validate,
  async (req, res) => {
    try {
      const filter = req.query.category ? { categories: req.query.category } : {};

      // Match the search text in the flyer's own fields or in its club's name.
      const searchTerm = req.query.search?.trim();
      if (searchTerm) {
        const pattern = new RegExp(escapeRegex(searchTerm), 'i');
        const matchingOrganizations = await Organization.find({ name: pattern }).select('_id');
        filter.$or = [
          { title: pattern },
          { description: pattern },
          { location: pattern },
          { organizationId: { $in: matchingOrganizations.map(org => org._id) } },
        ];
      }

      const flyers = await Flyer.find(filter)
        .sort({ starts_at: 1 })
        .populate('organizationId', 'name');

      return res.status(200).json({ success: true, flyers: flyers.map(toFlyerResponse) });
    } catch (err) {
      console.error('GET /api/flyers failed:', err);
      return res.status(500).json({ success: false, message: 'Something went wrong.' });
    }
  }
);

router.get('/:id', param('id').isMongoId().withMessage('Flyer not found.'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(404).json({ success: false, message: 'Flyer not found.' });
  }

  try {
    const flyer = await Flyer.findById(req.params.id).populate('organizationId', 'name');
    if (!flyer) {
      return res.status(404).json({ success: false, message: 'Flyer not found.' });
    }
    return res.status(200).json({ success: true, flyer: toFlyerResponse(flyer) });
  } catch (err) {
    console.error('GET /api/flyers/:id failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

router.put(
  '/:id',
  requireAuth,
  param('id').isMongoId().withMessage('Flyer not found.'),
  optionalString('title'),
  body('categories')
    .optional()
    .isArray({ min: 1 })
    .withMessage('categories must be a non-empty array.'),
  body('categories.*')
    .optional()
    .isString()
    .withMessage('categories must contain non-empty strings.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('categories must contain non-empty strings.'),
  body('starts_at')
    .optional()
    .isISO8601({ strict: true, strictSeparator: true })
    .withMessage('starts_at must be a valid date.'),
  optionalString('location'),
  optionalString('image'),
  body('organizationId').optional().isMongoId().withMessage('organizationId must be a valid ID.'),
  optionalString('description'),
  (req, res, next) => {
    const errors = validationResult(req).array();
    if (errors.some(error => error.location === 'params' && error.path === 'id')) {
      return res.status(404).json({ success: false, message: 'Flyer not found.' });
    }
    return validate(req, res, next);
  },
  async (req, res) => {
    const updates = matchedData(req, { locations: ['body'], includeOptionals: false });
    if (Object.keys(updates).length === 0) {
      return res
        .status(400)
        .json({ success: false, message: 'Provide at least one flyer field to update.' });
    }

    try {
      const flyer = await Flyer.findById(req.params.id);
      if (!flyer) {
        return res.status(404).json({ success: false, message: 'Flyer not found.' });
      }
      const sourceMembership = await findMembership(flyer.organizationId, req.userId);
      if (!sourceMembership) {
        return res.status(403).json({ success: false, message: 'Organization membership is required to edit this flyer.' });
      }

      let newOrganization;
      const organizationChanged = updates.organizationId !== undefined;
      if (organizationChanged && String(updates.organizationId) !== String(flyer.organizationId)) {
        if (sourceMembership.role !== 'admin') {
          return res.status(403).json({ success: false, message: 'Organization admin access is required to move this flyer.' });
        }
        newOrganization = await Organization.findById(updates.organizationId);
        if (!newOrganization) {
          return res.status(404).json({ success: false, message: 'Organization not found.' });
        }
        const destinationMembership = newOrganization.members.find((member) => String(member.userId) === String(req.userId));
        if (destinationMembership?.role !== 'admin') {
          return res.status(403).json({ success: false, message: 'You must be an admin of the destination organization to move this flyer.' });
        }
      }

      const updatedFlyer = await Flyer.findByIdAndUpdate(req.params.id, updates, {
        returnDocument: 'after',
        runValidators: true,
      }).populate('organizationId', 'name');

      if (newOrganization && String(flyer.organizationId) !== String(newOrganization._id)) {
        await Organization.findByIdAndUpdate(flyer.organizationId, {
          $pull: { flyers: flyer._id },
        });
        await Organization.findByIdAndUpdate(newOrganization._id, {
          $addToSet: { flyers: flyer._id },
        });
      }

      return res.status(200).json({ success: true, flyer: toFlyerResponse(updatedFlyer) });
    } catch (err) {
      console.error('PUT /api/flyers/:id failed:', err);
      return res.status(500).json({ success: false, message: 'Something went wrong.' });
    }
  }
);

router.delete('/:id', requireAuth, param('id').isMongoId().withMessage('Flyer not found.'), async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(404).json({ success: false, message: 'Flyer not found.' });
  }

  try {
    const flyer = await Flyer.findById(req.params.id);
    if (!flyer) {
      return res.status(404).json({ success: false, message: 'Flyer not found.' });
    }
    const membership = await findMembership(flyer.organizationId, req.userId);
    if (!membership) {
      return res.status(403).json({ success: false, message: 'Organization membership is required to delete this flyer.' });
    }

    await Flyer.deleteOne({ _id: flyer._id });
    await Organization.updateOne({ _id: flyer.organizationId }, { $pull: { flyers: flyer._id } });

    return res.status(200).json({ success: true, message: 'Flyer deleted successfully.' });
  } catch (err) {
    console.error('DELETE /api/flyers/:id failed:', err);
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

export default router;
