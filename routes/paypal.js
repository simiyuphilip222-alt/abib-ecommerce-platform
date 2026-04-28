import express from "express";
import fetch from "node-fetch";
import Order from "../models/order.js";
import Product from "../models/Product.js";
import generateAccessToken from "../services/generatePayPalToken.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const PAYPAL_BASE =
  process.env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
const PAYPAL_CURRENCY = process.env.PAYPAL_CURRENCY || "USD";

const normalizeItems = (items = []) =>
  items
    .map((item) => ({
      productId: item.productId || item.id,
      name: item.name || "Product",
      quantity: Math.max(1, Number(item.quantity || item.qty || 1)),
      unitAmount: Number(item.price || 0),
    }))
    .filter((item) => item.productId && Number.isFinite(item.unitAmount));

const computeTotal = (items) =>
  items
    .reduce((sum, item) => sum + item.unitAmount * item.quantity, 0)
    .toFixed(2);

router.get("/config", (_req, res) => {
  return res.json({
    success: true,
    clientId: process.env.PAYPAL_CLIENT_ID || "",
    currency: PAYPAL_CURRENCY,
    intent: "capture",
  });
});

router.post("/create-order", async (req, res) => {
  try {
    const items = normalizeItems(req.body.items || []);

    if (!items.length) {
      return res.status(400).json({ success: false, message: "Cart is empty" });
    }

    const accessToken = await generateAccessToken();

    if (!accessToken) {
      return res.status(500).json({
        success: false,
        message: "PayPal credentials are not configured correctly",
      });
    }

    const total = computeTotal(items);

    const response = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: PAYPAL_CURRENCY,
              value: total,
              breakdown: {
                item_total: {
                  currency_code: PAYPAL_CURRENCY,
                  value: total,
                },
              },
            },
            items: items.map((item) => ({
              name: item.name.slice(0, 127),
              unit_amount: {
                currency_code: PAYPAL_CURRENCY,
                value: item.unitAmount.toFixed(2),
              },
              quantity: String(item.quantity),
            })),
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("PayPal create order error:", data);
      return res.status(500).json({
        success: false,
        message: "Unable to create PayPal order",
        details: data,
      });
    }

    return res.json({ success: true, id: data.id });
  } catch (error) {
    console.error("PayPal create order exception:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to create PayPal order",
    });
  }
});

router.post("/capture-order", protect, async (req, res) => {
  try {
    const { orderID, items } = req.body;
    const normalizedItems = normalizeItems(items || []);

    if (!orderID) {
      return res
        .status(400)
        .json({ success: false, message: "Missing PayPal order id" });
    }

    if (!normalizedItems.length) {
      return res.status(400).json({ success: false, message: "Cart is empty" });
    }

    const accessToken = await generateAccessToken();

    if (!accessToken) {
      return res.status(500).json({
        success: false,
        message: "PayPal credentials are not configured correctly",
      });
    }

    const response = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderID}/capture`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("PayPal capture error:", data);
      return res.status(500).json({
        success: false,
        message: "Unable to capture PayPal order",
        details: data,
      });
    }

    const capture = data.purchase_units?.[0]?.payments?.captures?.[0];

    if (!capture || capture.status !== "COMPLETED") {
      return res.status(400).json({
        success: false,
        message: "Payment was not completed",
      });
    }

    const existingOrder = await Order.findOne({ paypalCaptureId: capture.id });

    if (existingOrder) {
      return res.json({
        success: true,
        order: existingOrder,
        paypalData: data,
      });
    }

    const products = await Product.find({
      _id: { $in: normalizedItems.map((item) => item.productId) },
    }).lean();
    const productMap = new Map(
      products.map((product) => [String(product._id), product])
    );

    const validatedItems = normalizedItems.map((item) => {
      const product = productMap.get(String(item.productId));

      return {
        productId: item.productId,
        name: product?.name || item.name,
        price: Number(product?.price ?? item.unitAmount),
        quantity: item.quantity,
      };
    });

    const order = await Order.create({
      customerId: req.user._id,
      items: validatedItems,
      total: Number(capture.amount?.value || computeTotal(normalizedItems)),
      currency: capture.amount?.currency_code || PAYPAL_CURRENCY,
      paymentStatus: "Paid",
      paypalOrderId: data.id,
      paypalCaptureId: capture.id,
      paymentDetails: data,
    });

    await Promise.all(
      validatedItems.map((item) =>
        Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: -item.quantity, soldCount: item.quantity },
        })
      )
    );

    return res.json({
      success: true,
      message: "Order processed successfully",
      order,
      paypalData: data,
    });
  } catch (error) {
    console.error("Capture Order Exception:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to process order",
    });
  }
});

export default router;
