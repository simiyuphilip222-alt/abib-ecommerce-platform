import { kafka } from "../kafka.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

const consumer = kafka.consumer({ groupId: "order-group" });

await consumer.connect();
await consumer.subscribe({ topic: "order-events" });

await consumer.run({
  eachMessage: async ({ message }) => {
    const event = JSON.parse(message.value.toString());

    if (event.type === "ORDER_CREATED") {
      const order = await Order.findById(event.orderId);

      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: -item.quantity, soldCount: item.quantity },
        });
      }

      order.status = "packed";
      await order.save();
    }
  },
});