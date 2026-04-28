// routes/paypal.js (or add to your existing app.js/server.js)
import express from "express";
import fetch from "node-fetch"; // make sure you installed node-fetch
import Order from "../models/Order.js"; // MongoDB Order model
import generateAccessToken from "../services/generateAccessToken.js"; // your PayPal token generator

const router = express.Router();
const BASE = "https://api-m.sandbox.paypal.com"; // or live base URL

router.post("/capture-order", async (req, res) => {
  try {
    const { orderID, userId } = req.body; // frontend sends userId if available
    const accessToken = await generateAccessToken();

    const response = await fetch(`${BASE}/v2/checkout/orders/${orderID}/capture`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Capture Order Error:", data);
      return res.status(500).json(data);
    }

    const purchaseUnit = data.purchase_units[0];
    const captureId = purchaseUnit.payments.captures[0].id;

    // Save order in MongoDB
    const order = await Order.create({
      _id: captureId,          // using PayPal captureId as order _id
      customerId: userId || null,
      total: Number(purchaseUnit.amount.value),
      status: data.status,
      date: new Date(),
    });

    console.log("Order captured and saved in MongoDB:", captureId);

    res.json({
      message: "Order captured successfully",
      order,
      paypalData: data,
    });
  } catch (error) {
    console.error("Capture Order Exception:", error);
    res.status(500).json({ error: "Failed to capture order" });
  }
});

export default router;