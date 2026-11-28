const express = require('express');
const mongoose = require('mongoose');
const { body } = require('express-validator');
const Claim = require('../models/Claim');
const Item = require('../models/Item');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id' });
  next();
});

// POST /api/claims  - submit a claim on an item
router.post(
  '/',
  [
    body('itemId').custom((v) => mongoose.isValidObjectId(v)).withMessage('Invalid item id'),
    body('message').isString().trim().isLength({ min: 5, max: 500 }).withMessage('Explain why this item is yours (5-500 characters)'),
    body('contact').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }).withMessage('Contact is too long'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const item = await Item.findById(req.body.itemId);
      if (!item) return res.status(404).json({ message: 'Item not found' });
      if (item.status !== 'open') return res.status(400).json({ message: 'This item is already resolved' });
      if (item.reportedBy.equals(req.user._id)) return res.status(400).json({ message: 'You cannot claim your own listing' });
      if (await Claim.findOne({ item: item._id, claimant: req.user._id })) {
        return res.status(409).json({ message: 'You have already submitted a claim for this item' });
      }
      const claim = await Claim.create({
        item: item._id,
        claimant: req.user._id,
        message: req.body.message,
        contact: req.body.contact || '',
      });
      res.status(201).json({ claim });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/claims/mine  - claims I have submitted
router.get('/mine', async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id }).sort('-createdAt').populate('item', 'name type status');
    res.json({ claims });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/received  - claims on items I reported
router.get('/received', async (req, res, next) => {
  try {
    const mine = await Item.find({ reportedBy: req.user._id }).select('_id');
    const claims = await Claim.find({ item: { $in: mine.map((i) => i._id) } })
      .sort('-createdAt')
      .populate('item', 'name type status')
      .populate('claimant', 'name email');
    res.json({ claims });
  } catch (err) {
    next(err);
  }
});

// GET /api/claims/item/:id  - claims for one item (owner or admin only)
router.get('/item/:id', async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (req.user.role !== 'admin' && !item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the person who reported this item can see its claims' });
    }
    const claims = await Claim.find({ item: item._id }).sort('-createdAt').populate('claimant', 'name email');
    res.json({ claims });
  } catch (err) {
    next(err);
  }
});

// PUT /api/claims/:id/status  - approve or reject (item owner or admin)
router.put('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ message: 'Status must be approved or rejected' });
    const claim = await Claim.findById(req.params.id).populate('item');
    if (!claim || !claim.item) return res.status(404).json({ message: 'Claim not found' });
    const item = claim.item;
    if (req.user.role !== 'admin' && !item.reportedBy.equals(req.user._id)) {
      return res.status(403).json({ message: 'Only the item owner or an admin can review claims' });
    }
    if (claim.status !== 'pending') return res.status(400).json({ message: 'This claim has already been reviewed' });

    claim.status = status;
    await claim.save();
    if (status === 'approved') {
      item.status = 'resolved';
      await item.save();
      await Claim.updateMany({ item: item._id, _id: { $ne: claim._id }, status: 'pending' }, { status: 'rejected' });
    }
    res.json({ claim });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/claims/:id  - claimant withdraws a pending claim
router.delete('/:id', async (req, res, next) => {
  try {
    const claim = await Claim.findById(req.params.id);
    if (!claim) return res.status(404).json({ message: 'Claim not found' });
    if (!claim.claimant.equals(req.user._id)) return res.status(403).json({ message: 'You can only withdraw your own claims' });
    if (claim.status !== 'pending') return res.status(400).json({ message: 'Only pending claims can be withdrawn' });
    await claim.deleteOne();
    res.json({ message: 'Claim withdrawn' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
