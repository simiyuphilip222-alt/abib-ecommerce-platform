import express from "express";
import Product from "../models/Product.js";
import { tagProduct } from "../controllers/taggingController.js";

const router = express.Router();

router.get("/categories", async (_req, res) => {
  try {
    const [categories, tags] = await Promise.all([
      Product.distinct("category"),
      Product.distinct("tags"),
    ]);

    const uniqueOptions = [
      ...new Set(
        [...tags, ...categories]
          .filter(Boolean)
          .map((value) => String(value).trim().toLowerCase())
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));

    return res.json({
      success: true,
      data: {
        categories: uniqueOptions,
        tags: [
          ...new Set(
            tags
              .filter(Boolean)
              .map((value) => String(value).trim().toLowerCase())
          ),
        ].sort((a, b) => a.localeCompare(b)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load catalog filters",
    });
  }
});

router.post("/:productId", tagProduct);

export default router;
