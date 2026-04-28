const express = require("express");
const router = express.Router();

const {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} = require("../controllers/wishlistController");

const { protect } = require("../middleware/authMiddleware");

/**
 * ❤️ WISHLIST ROUTES (USER ONLY)
 * Base: /api/wishlist
 */

// 📌 Get user wishlist
router.get("/", protect, getWishlist);

// ➕ Add product to wishlist
router.post("/", protect, addToWishlist);

// ❌ Remove product from wishlist
router.delete("/:productId", protect, removeFromWishlist);

module.exports = router;