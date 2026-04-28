import express from "express";
import Product from "../models/Product.js";

const router = express.Router();

// GET /api/products?limit=20&page=1
router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const products = await Product.find()
      .sort({ _id: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments();

    // Format products for frontend
    const formatted = products.map((p) => {
      const colors = p.variants ? [...new Set(p.variants.map((v) => v.color).filter(Boolean))] : [];
      const sizes = p.variants ? [...new Set(p.variants.map((v) => v.size).filter(Boolean))] : [];
      const totalStock = p.variants ? p.variants.reduce((sum, v) => sum + (v.stock || 0), 0) : p.stock || 0;

      return {
        _id: p._id,
        name: p.name,
        shortDescription: p.shortDescription,
        longDescription: p.longDescription,
        price: p.price,
        comparePrice: p.comparePrice,
        currency: p.currency || "USD",
        images: p.images || [],
        mainImage: p.image || (p.images?.[0] || null),
        video: p.video || null,
        variants: p.variants || [],
        colors,
        sizes,
        stock: totalStock,
        rating: p.rating || 0,
        category: p.category,
        brand: p.brand,
        supplier: p.supplier,
        tags: p.tags || [],
        shippingCost: p.shippingCost || null,
        source: p.source || "CJ",
        createdAt: p.createdAt,
      };
    });

    res.json({
      success: true,
      data: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("Error fetching products:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
});

export default router;