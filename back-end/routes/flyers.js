import express from 'express';
import { param, query, validationResult } from 'express-validator';
import Flyer from '../models/Flyer.js';
import Organization from '../models/Organization.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { title, categories, starts_at, location, image, organizationId, description } = req.body ?? {};

  if (!title || !categories || !starts_at || !location || !organizationId || !description) {
    return res.status(400).json({ success: false, message: 'Missing required flyer fields.' });
  }

  if (!Array.isArray(categories) || categories.length === 0) {
    return res.status(400).json({ success: false, message: 'categories must be a non-empty array.' });
  }

  try {
    const organization = await Organization.findById(organizationId);
    if (!organization) {
      return res.status(404).json({ success: false, message: 'Organization not found.' });
    }

    const flyer = await Flyer.create({
      title,
      categories,
      starts_at,
      location,
      image,
      organizationId: organization._id,
      description,
    });
    await Organization.findByIdAndUpdate(organization._id, {
      $addToSet: { flyers: flyer._id },
    });
    await flyer.populate('organizationId', 'name');

    return res.status(201).json({ success: true, flyer: toFlyerResponse(flyer) });
  } catch (err) {
    console.error('POST /api/flyers failed:', err);
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ success: false, message: err.message });
    }
    return res.status(500).json({ success: false, message: 'Something went wrong.' });
  }
});

function toFlyerResponse(doc) {
  const flyer = doc.toJSON();
  const organization = doc.organizationId;
  const organizationId = doc.populated('organizationId');

  return {
    ...flyer,
    organizationId: String(organizationId ?? organization?.id ?? organization ?? ''),
    organizationName: organization?.name ?? null,
  };
}

router.get(
  '/',
  query('category').optional().isString().withMessage('category must be a single string.'),
  validate,
  async (req, res) => {
    try {
      const filter = req.query.category ? { categories: req.query.category } : {};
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

export default router;
