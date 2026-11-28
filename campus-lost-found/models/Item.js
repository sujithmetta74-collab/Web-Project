const mongoose = require('mongoose');
const { CATEGORIES } = require('../config/constants');

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['lost', 'found'], required: true },
    name: { type: String, required: [true, 'Item name is required'], trim: true, maxlength: 100 },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    date: { type: Date, required: true },
    imageUrl: { type: String, default: '' },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

itemSchema.index({ name: 'text', description: 'text' });
itemSchema.index({ date: -1 });

module.exports = mongoose.model('Item', itemSchema);
