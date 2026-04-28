const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");

const { protect, adminOnly } = require("../middleware/authMiddleware");

/**
 * 📦 PRODUCT ROUTES (ABIB MARKETPLACE)
 * Base: /api/products
 */

/* =========================
   PUBLIC ROUTES
========================= */

// 🔍 GET ALL PRODUCTS
router.get("/", productController.getAllProducts);

// 📄 GET SINGLE PRODUCT
router.get("/:id", productController.getProductById);

/* =========================
   ADMIN ONLY ROUTES
========================= */

// ➕ CREATE PRODUCT
router.post("/", protect, adminOnly, productController.createProduct);

// ✏️ UPDATE PRODUCT
router.put("/:id", protect, adminOnly, productController.updateProduct);

// ❌ DELETE PRODUCT
router.delete("/:id", protect, adminOnly, productController.deleteProduct);

module.exports = router;