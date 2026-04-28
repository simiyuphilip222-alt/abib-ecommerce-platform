import { v4 as uuidv4 } from "uuid";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import { cjRequest } from "../imports/cjApi.js"; // ✅ uses cached CJ token

export async function createOrder(userId, items, paypalCaptureId) {
  const insertedItems = [];
  const failedItems = [];

  if (!userId) {
    return { success: false, orderData: null, insertedItems: [], failedItems: items };
  }

  // Ensure items is an array
  if (!Array.isArray(items)) items = [];

  // 1️⃣ Calculate total amount safely
  const totalAmount = items.reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const quantity = Number(item.quantity) || 0;
    return sum + price * quantity;
  }, 0);

  // 2️⃣ Create order in MongoDB
  const orderData = await Order.create({
    _id: uuidv4(),
    userId,
    total: totalAmount,
    status: "paid",
    paypalCaptureId,
    date: new Date(),
  });

  // 3️⃣ Handle items (stock reduction)
  for (const item of items) {
    const product = await Product.findById(item.id);

    if (!product || product.stock < item.quantity) {
      failedItems.push(item);
      continue;
    }

    // Reduce stock
    product.stock -= item.quantity;
    await product.save();

    insertedItems.push({
      ...item,
      cj_product_id: product.suppliers?.[0]?.supplierProductId || null,
    });
  }

  // 4️⃣ Send order to CJdropshipping using centralized cjRequest
  if (insertedItems.length > 0) {
    const cjProducts = insertedItems
      .filter((i) => i.cj_product_id)
      .map((item) => ({
        productId: item.cj_product_id,
        quantity: item.quantity,
      }));

    if (cjProducts.length > 0) {
      try {
        const result = await cjRequest("/shopping/order/createOrder", {
          orderNumber: orderData._id,
          products: cjProducts,
        });

        if (!result || result.code !== 200) {
          console.error("❌ CJ order creation failed:", result);
        } else {
          console.log("✅ CJ order created:", result.orderId || result);
        }
      } catch (err) {
        console.error("❌ CJ order creation error:", err.message || err);
      }
    }
  }

  const success = insertedItems.length > 0;
  return { success, orderData, insertedItems, failedItems };
}

export default createOrder;