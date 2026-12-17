const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }
  },
  { timestamps: true }
);

// One row per (user, product): duplicates are impossible at the database level
wishlistSchema.index({ user: 1, product: 1 }, { unique: true });
// Serves cleanup when a product is deleted
wishlistSchema.index({ product: 1 });

module.exports = mongoose.model('Wishlist', wishlistSchema);
