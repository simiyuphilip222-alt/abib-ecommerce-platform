import express from "express";
import mongoose from "mongoose";
import Order from "./models/Order.js";
import { kafka } from "./kafka.js";

const app = express();
app.use(express.json());

mongoose.connect(process.env.MONGO_URL);

/* CREATE ORDER */
app.post("/", async (req, res) => {
  const order = await Order.create(req.body);

  const producer = kafka.producer();
  await producer.connect();

  await producer.send({
    topic: "order-events",
    messages: [
      {
        value: JSON.stringify({
          type: "ORDER_CREATED",
          orderId: order._id,
        }),
      },
    ],
  });

  res.json(order);
});

app.listen(5000, () => console.log("Order service running"));