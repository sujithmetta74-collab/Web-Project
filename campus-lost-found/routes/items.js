const express = require('express');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { body } = require('express-validator');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { CATEGORIES } = require('../config/constants');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const canManage = (item, user) => user.role === 'admin' || item.reportedBy.equals(user._id);

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid item id' });
  next();
});

const notFuture = (v) => new Date(v) <= new Date(Date.now() + 24 * 60 * 60 * 1000);

const createRules = [
  body('type').isIn(['lost', 'found']).withMessage('Type must be lost or found'),
  body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Item name must be 2-100 characters'),
  body('category').isIn(CATEGORIES).withMessage('Choose a valid category'),
  body('description').isString().trim().isLength({ min: 5, max: 1000 }).withMessage('Description must be 5-1000 characters'),
  body('location').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Location is required'),
  body('date').isISO8601().withMessage('Enter a valid date').bail().custom(notFuture).withMessage('Date cannot be in the future'),
];

const updateRules = [
  body('name').optional().isString().trim().isLength({ min: 2, max: 100 }).withMessage('Item name must be 2-100 characters'),
  body('category').optional().isIn(CATEGORIES).withMessage('Choose a valid category'),
  body('description').optional().isString().trim().isLength({ min: 5, max: 1000 }).withMessage('Description must be 5-1000 characters'),
  body('location').optional().isString().trim().isLength({ min: 2, max: 100 }).withMessage('Location is required'),
  body('date').optional().isISO8601().withMessage('Enter a valid date').bail().custom(notFuture).withMessage('Date cannot be in the future'),
  body('status').optional().isIn(['open', 'resolved']).withMessage('Status must be open or resolved'),
];

// GET /api/items  - public search with filters, date sorting and pagination
router.get('/', async (req, res, next) => {
  try {
    const { type, category, status } = req.query;
    const q = str(req.query.q);
    const location = str(req.query.location);
    const filter = {};

    if (['lost', 'found'].includes(type)) filter.type = type;
    if (CATEGORIES.includes(category)) filter.category = category;
    if (location) filter.location = new RegExp(escapeRegex(location), 'i');
    if (status !== 'all') filter.status = status === 'resolved' ? 'resolved' : 'open';
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ name: rx }, { description: rx }, { location: rx }];
    }

    const sort = req.query.sort === 'oldest' ? { date: 1, createdAt: 1 } : { date: -1, createdAt: -1 }; // custom feature: date sorting
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 9, 1), 50);
    const page = Math.max(parseInt(req.query.page) || 1, 1);

    const [items, total] = await Promise.all([
      Item.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('reportedBy', 'name'),
      Item.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/duplicates  - custom feature: possible-match / duplicate-item alert
router.get('/duplicates', async (req, res, next) => {
  try {
    const words = str(req.query.name).toLowerCase().split(/\s+/).filter((w) => w.length > 2).slice(0, 5);
    if (!words.length) return res.json({ matches: [] });
    const location = str(req.query.location).toLowerCase();

    const filter = { status: 'open', $or: words.map((w) => ({ name: new RegExp(escapeRegex(w), 'i') })) };
    if (CATEGORIES.includes(req.query.category)) filter.category = req.query.category;

    const found = await Item.find(filter).sort({ createdAt: -1 }).limit(20).select('name type category location date');
    const matches = found
      .map((it) => {
        let score = words.filter((w) => it.name.toLowerCase().includes(w)).length;
        if (location && it.location.toLowerCase() === location) score += 1;
        return { item: it, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((m) => m.item);
    res.json({ matches });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/mine  - listings of the logged-in user, with pending-claim counts
router.get('/mine', protect, async (req, res, next) => {
  try {
    const items = await Item.find({ reportedBy: req.user._id }).sort('-createdAt').lean();
    const counts = await Claim.aggregate([
      { $match: { item: { $in: items.map((i) => i._id) }, status: 'pending' } },
      { $group: { _id: '$item', n: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json({ items: items.map((i) => ({ ...i, pendingClaims: map[String(i._id)] || 0 })) });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate('reportedBy', 'name');
    if (!item) return res.status(404).json({ message: 'Item not found' });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

// POST /api/items  - multipart form (optional "image") or JSON
router.post('/', protect, upload.single('image'), createRules, validate, async (req, res, next) => {
  try {
    const { type, name, category, description, location, date } = req.body;
    const item = await Item.create({
      type, name, category, description, location, date,
      imageUrl: req.file ? `/uploads/${req.file.filename}` : '',
      reportedBy: req.user._id,
    });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

// PUT /api/items/:id  - owner or admin
router.put('/:id', protect, updateRules, validate, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (!canManage(item, req.user)) return res.status(403).json({ message: 'You can only edit your own listings' });
    ['name', 'category', 'description', 'location', 'date', 'status'].forEach((f) => {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    });
    await item.save();
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/items/:id  - owner or admin
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Item not found' });
    if (!canManage(item, req.user)) return res.status(403).json({ message: 'You can only delete your own listings' });
    await Claim.deleteMany({ item: item._id });
    if (item.imageUrl) fs.unlink(path.join(__dirname, '..', 'uploads', path.basename(item.imageUrl)), () => {});
    await item.deleteOne();
    res.json({ message: 'Item deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
