import express from "express";
import {
  createOrder,
  deleteOrder,
  getAllOrders,
  getOrderById,
  getUserOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

/* =========================
   USER ROUTES (PROTECTED)
========================= */

// 🛒 Create order (customer)
router.post("/", protect, createOrder);

// 👤 Get logged-in user's orders
router.get("/user/:customerId", protect, getUserOrders);


/* =========================
   ADMIN ROUTES
========================= */

// 📦 Get all orders
router.get("/", protect, adminOnly, getAllOrders);

// 📄 Get single order
router.get("/:orderId", protect, adminOnly, getOrderById);

// ✏️ Update order status
router.put("/:orderId", protect, adminOnly, updateOrderStatus);

// ❌ Delete order
router.delete("/:orderId", protect, adminOnly, deleteOrder);

export default router;