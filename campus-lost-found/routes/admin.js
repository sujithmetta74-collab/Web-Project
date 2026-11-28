const express = require('express');
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();
router.use(protect, adminOnly);

const group = (Model, field) =>
  Model.aggregate([{ $group: { _id: `$${field}`, n: { $sum: 1 } } }]).then((rows) =>
    Object.fromEntries(rows.map((r) => [r._id, r.n]))
  );

// GET /api/admin/stats
router.get('/stats', async (req, res, next) => {
  try {
    const [users, items, claims, byType, byCategory, byStatus, claimsByStatus] = await Promise.all([
      User.countDocuments(),
      Item.countDocuments(),
      Claim.countDocuments(),
      group(Item, 'type'),
      group(Item, 'category'),
      group(Item, 'status'),
      group(Claim, 'status'),
    ]);
    res.json({ users, items, claims, byType, byCategory, byStatus, claimsByStatus });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/items  - every listing, open or resolved
router.get('/items', async (req, res, next) => {
  try {
    res.json({ items: await Item.find().sort('-createdAt').populate('reportedBy', 'name email') });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/claims
router.get('/claims', async (req, res, next) => {
  try {
    const claims = await Claim.find().sort('-createdAt').populate('item', 'name type status').populate('claimant', 'name email');
    res.json({ claims });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users
router.get('/users', async (req, res, next) => {
  try {
    res.json({ users: await User.find().sort('-createdAt') });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
