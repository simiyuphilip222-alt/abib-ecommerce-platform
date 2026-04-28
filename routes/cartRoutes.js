const express = require("express");
const router = express.Router();

const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} = require("../controllers/cartController");

const { protect } = require("../middleware/authMiddleware");

/**
 * 🛒 CART ROUTES (USER ONLY)
 * Base: /api/cart
 */

// 📦 Get user cart
router.get("/", protect, getCart);

// ➕ Add item to cart
router.post("/", protect, addToCart);

// ✏️ Update quantity
router.put("/", protect, updateCartItem);

// ❌ Remove item from cart
router.delete("/:productId", protect, removeFromCart);

// 🧹 Clear cart
router.delete("/", protect, clearCart);

module.exports = router;