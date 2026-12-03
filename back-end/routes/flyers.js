import express from 'express';
import { param, query, validationResult } from 'express-validator';
import Flyer from '../models/Flyer.js';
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
