// ABIB_backend/routes/cjRoutes.js
import express from "express";
import { fetchProducts, createOrder, trackOrder } from "../utils/cjdropshipping.js";

const router = express.Router();

// Fetch all CJ products
router.get("/products", async (req, res) => {
  const products = await fetchProducts();
  res.json(products);
});

// Create CJ order
router.post("/orders", async (req, res) => {
  const orderData = req.body;
  const result = await createOrder(orderData);
  res.json(result);
});

// Track CJ order
router.get("/orders/:id/tracking", async (req, res) => {
  const tracking = await trackOrder(req.params.id);
  res.json(tracking);
});

export default router;