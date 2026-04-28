import express from "express";
import Product from "../models/Product.js";
import Order from "../models/order.js";
import User from "../models/User.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, adminOnly);

router.get("/overview", async (_req, res) => {
  try {
    const [orders, totalProducts, lowStockProducts, totalCustomers] =
      await Promise.all([
        Order.find()
          .sort({ createdAt: -1 })
          .populate("customerId", "name email")
          .lean(),
        Product.countDocuments(),
        Product.countDocuments({ stock: { $lte: 5 } }),
        User.countDocuments({ role: "user" }),
      ]);

    const revenue = orders.reduce(
      (sum, order) => sum + Number(order.total || 0),
      0
    );

    return res.json({
      success: true,
      data: {
        revenue,
        totalOrders: orders.length,
        paidOrders: orders.filter((order) => order.paymentStatus === "Paid")
          .length,
        totalProducts,
        lowStockProducts,
        totalCustomers,
        recentOrders: orders.slice(0, 8),
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Error fetching admin overview" });
  }
});

// Get admin alerts
router.get("/alerts", async (req, res) => {
  try {
    const products = await Product.find();

    let alerts = [];

    products.forEach((product) => {
      // Out of stock
      if (product.stock === 0) {
        alerts.push({
          type: "OUT_OF_STOCK",
          message: `${product.name} is out of stock from all suppliers`
        });
      }

      // Low stock
      if (product.stock > 0 && product.stock < 5) {
        alerts.push({
          type: "LOW_STOCK",
          message: `${product.name} stock is running low`
        });
      }

      // Check if selling below supplier price
      const belowCost = Array.isArray(product.suppliers)
        ? product.suppliers.some((s) => s.supplierPrice > product.price)
        : false;
      if (belowCost) {
        alerts.push({
          type: "LOSS_WARNING",
          message: `${product.name} may sell below supplier cost`
        });
      }
    });

    res.json(alerts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching admin alerts" });
  }
});

export default router;
