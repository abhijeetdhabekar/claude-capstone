const express = require('express');
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist
} = require('../controllers/wishlistController');
const { protect } = require('../middleware/authMiddleware');
const { wishlistMutationLimiter } = require('../middleware/wishlistLimiter');

const router = express.Router();

router.use(protect);

router.get('/', getWishlist);
router
  .route('/:productId')
  .post(wishlistMutationLimiter, addToWishlist)
  .delete(wishlistMutationLimiter, removeFromWishlist);

module.exports = router;
