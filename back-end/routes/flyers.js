import express from 'express';
import { body, matchedData, param, query, validationResult } from 'express-validator';
import Flyer from '../models/Flyer.js';
import Organization from '../models/Organization.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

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

function requiredString(field) {
  return body(field)
    .isString()
    .withMessage(`${field} must be a string.`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(`${field} is required.`);
}

router.post(
  '/',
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

      const flyer = await Flyer.create(fields);
      await Organization.updateOne({ _id: organization._id }, { $addToSet: { flyers: flyer._id } });
      await flyer.populate('organizationId', 'name');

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
