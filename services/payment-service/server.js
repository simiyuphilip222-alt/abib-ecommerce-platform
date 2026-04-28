import express from "express";
import mongoose from "mongoose";
import Order from "./models/Order.js";

const app = express();
app.use(express.json());

mongoose.connect(process.env.MONGO_URL);

/* CREATE PAYMENT INTENT */
app.post("/intent", async (req, res) => {
  const order = await Order.findById(req.body.orderId);

  if (!order) return res.status(404).json({ error: "Not found" });

  order.paymentStatus = "pending";
  await order.save();

  res.json({
    message: "Payment intent created",
    orderId: order._id,
    amount: order.totalAmount,
  });
});

app.listen(5000, () => console.log("Payment service running"));