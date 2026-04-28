import express from "express";
import createOrder from "../services/createOrderService.js";
import Product from "../models/Product.js"; // Product model

const router = express.Router();

// GET: fetch all real products from MongoDB with images & videos
router.get("/products", async (req, res) => {
  try {
    // Fetch products from MongoDB
    const products = await Product.find({}).lean();

    // Transform to include main image and video URLs for frontend
    const formattedProducts = products.map((p) => ({
      id: p._id,
      name: p.name,
      price: p.price,
      stock: p.stock,
      shortDescription: p.shortDescription || "",
      longDescription: p.longDescription || "",
      images: p.suppliers
        .flatMap((s) => s.images || [])
        .filter(Boolean), // collect all supplier images
      videos: p.suppliers
        .flatMap((s) => s.videos || [])
        .filter(Boolean), // collect all supplier videos
    }));

    res.json(formattedProducts);
  } catch (err) {
    console.error("Failed to fetch products:", err);
    res.status(500).json({ message: "Failed to fetch products" });
  }
});

// POST: create order
router.post("/create", async (req, res) => {
  try {
    const { userId, items, paypalCaptureId } = req.body;

    // Validate items
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Items must be an array and cannot be empty",
      });
    }

    const result = await createOrder(userId, items, paypalCaptureId);
    res.json(result);
  } catch (err) {
    console.error("Error creating order:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
});

export default router;