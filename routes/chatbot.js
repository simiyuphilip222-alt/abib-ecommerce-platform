import express from "express";
import { getAIResponse } from "../services/aiChatService.js"; // Your AI logic
import Product from "../models/product.js";

const router = express.Router();

// POST /api/chatbot
router.post("/", async (req, res) => {
  try {
    const { message } = req.body;

    // AI generates response text
    const textResponse = await getAIResponse(message);

    // Optionally, search products based on message
    const products = await Product.find({ name: { $regex: message, $options: "i" } }).limit(5);

    res.json({ text: textResponse, products });
  } catch (err) {
    console.error(err);
    res.status(500).json({ text: "Something went wrong.", products: [] });
  }
});

export default router;