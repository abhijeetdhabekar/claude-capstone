const asyncHandler = require('express-async-handler');
const mongoose = require('mongoose');
const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');

const MAX_ITEMS = 100;
const PRODUCT_FIELDS = 'name price image category brand countInStock rating numReviews';

const getValidProductId = (req, res) => {
  const { productId } = req.params;
  if (!mongoose.isValidObjectId(productId)) {
    res.status(400);
    throw new Error('Invalid product id');
  }
  return productId;
};

// @desc    List wishlist items for the logged-in user (newest first)
// @route   GET /api/wishlist
// @access  Private
const getWishlist = asyncHandler(async (req, res) => {
  const rows = await Wishlist.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .populate('product', PRODUCT_FIELDS)
    .lean();

  const wishlist = rows.filter((row) => row.product).map((row) => row.product);

  // Self-heal rows whose product no longer exists (best effort)
  const staleIds = rows.filter((row) => !row.product).map((row) => row._id);
  if (staleIds.length > 0) {
    try {
      await Wishlist.deleteMany({ _id: { $in: staleIds }, user: req.user._id });
    } catch (err) {
      console.error(`Wishlist stale-row cleanup failed: ${err.message}`);
    }
  }

  res.json({ success: true, count: wishlist.length, wishlist });
});

// @desc    Add a product to the wishlist (idempotent)
// @route   POST /api/wishlist/:productId
// @access  Private
const addToWishlist = asyncHandler(async (req, res) => {
  const productId = getValidProductId(req, res);
  const userId = req.user._id;

  if (!(await Product.exists({ _id: productId }))) {
    res.status(404);
    throw new Error('Product not found');
  }

  // Fast-fail at the cap, unless the product is already saved (then it is a no-op)
  const currentCount = await Wishlist.countDocuments({ user: userId });
  if (currentCount >= MAX_ITEMS && !(await Wishlist.exists({ user: userId, product: productId }))) {
    res.status(400);
    throw new Error(`Wishlist limit reached (${MAX_ITEMS} items)`);
  }

  let created = false;
  try {
    const result = await Wishlist.updateOne(
      { user: userId, product: productId },
      { $setOnInsert: { user: userId, product: productId } },
      { upsert: true }
    );
    created = result.upsertedCount === 1;
  } catch (err) {
    // A concurrent request inserted the same pair first: treat as already saved
    if (err.code !== 11000) throw err;
  }

  // Concurrent adds can pass the fast-fail check together. Verify by arrival order
  // (_id): only rows ranked beyond the cap are rolled back, so the first N survive.
  if (created) {
    const saved = await Wishlist.findOne({ user: userId, product: productId }).select('_id').lean();
    // The row can vanish before this check (e.g. a concurrent delete): nothing left to verify
    const rank = saved
      ? await Wishlist.countDocuments({ user: userId, _id: { $lte: saved._id } })
      : 0;
    if (rank > MAX_ITEMS) {
      await Wishlist.deleteOne({ user: userId, product: productId });
      res.status(400);
      throw new Error(`Wishlist limit reached (${MAX_ITEMS} items)`);
    }
  }

  const count = await Wishlist.countDocuments({ user: userId });

  res.status(created ? 201 : 200).json({ success: true, productId, saved: true, count });
});

// @desc    Remove a product from the wishlist (idempotent)
// @route   DELETE /api/wishlist/:productId
// @access  Private
const removeFromWishlist = asyncHandler(async (req, res) => {
  const productId = getValidProductId(req, res);

  await Wishlist.deleteOne({ user: req.user._id, product: productId });
  const count = await Wishlist.countDocuments({ user: req.user._id });

  res.json({ success: true, productId, saved: false, count });
});

module.exports = { getWishlist, addToWishlist, removeFromWishlist, MAX_ITEMS };
