import mongoose from "mongoose";
import Order from "../models/order.js";

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

/* =========================
   NORMALIZE ITEMS
========================= */
const normalizeOrderItems = (items = []) =>
  items.map((item) => ({
    productId: item.productId || item.id,
    name: item.name,
    price: Number(item.price || 0),
    quantity: Number(item.quantity || item.qty || 1),
  }));

/* =========================
   CREATE ORDER (SECURE)
   - USER IS ALWAYS FROM TOKEN
========================= */
export const createOrder = async (req, res) => {
  try {
    const { items, cartItems, total, paymentStatus, paypalCaptureId } =
      req.body;

    const customerId = req.user.id; // 🔐 SECURE FIX

    const normalizedItems = normalizeOrderItems(items || cartItems || []);

    if (!customerId || !isValidObjectId(customerId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid authenticated user",
      });
    }

    if (!normalizedItems.length) {
      return res.status(400).json({
        success: false,
        message: "Cart is empty",
      });
    }

    const invalidItem = normalizedItems.find(
      (item) =>
        !item.productId ||
        !isValidObjectId(item.productId) ||
        item.quantity < 1 ||
        item.price < 0
    );

    if (invalidItem) {
      return res.status(400).json({
        success: false,
        message: "Invalid order items",
      });
    }

    const computedTotal = Number(
      total ||
        normalizedItems.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        )
    );

    const newOrder = await Order.create({
      customerId,
      items: normalizedItems,
      total: computedTotal,
      paymentStatus: paymentStatus || (paypalCaptureId ? "Paid" : "Unpaid"),
    });

    const io = req.app.get("io");
    if (io) io.emit("newOrder", newOrder);

    return res.status(201).json({
      success: true,
      order: newOrder,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* =========================
   ADMIN - GET ALL ORDERS
========================= */
export const getAllOrders = async (_req, res) => {
  try {
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .populate("items.productId");

    return res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* =========================
   USER - GET MY ORDERS (SECURE)
========================= */
export const getUserOrders = async (req, res) => {
  try {
    const userId = req.user.id;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id",
      });
    }

    const orders = await Order.find({ customerId: userId }).sort({
      createdAt: -1,
    });

    return res.json({
      success: true,
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* =========================
   GET ORDER BY ID
   (Admin safe version - can be restricted further later)
========================= */
export const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    const order = await Order.findById(orderId).populate(
      "items.productId"
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.json({
      success: true,
      order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* =========================
   ADMIN - UPDATE ORDER STATUS
========================= */
export const updateOrderStatus = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      orderId,
      { status },
      { new: true }
    );

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const io = req.app.get("io");
    if (io) io.emit("orderStatusUpdate", updatedOrder);

    return res.json({
      success: true,
      order: updatedOrder,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/* =========================
   ADMIN - DELETE ORDER
========================= */
export const deleteOrder = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    const deletedOrder = await Order.findByIdAndDelete(orderId);

    if (!deletedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.json({
      success: true,
      message: "Order deleted",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};