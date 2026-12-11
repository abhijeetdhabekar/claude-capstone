const rateLimit = require('express-rate-limit');

// Per-user limit on wishlist writes. Keyed by user id (route runs after `protect`).
const wishlistMutationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.WISHLIST_RATE_LIMIT_MAX) || 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { success: false, message: 'Too many wishlist requests, please slow down' }
});

module.exports = { wishlistMutationLimiter };
