const checkoutNodeJssdk = require('@paypal/checkout-server-sdk');
const client = require('../paypalClient');
const Order = require('../models/Order');
const Product = require('../models/Product');
const mongoose = require('mongoose');

exports.capturePayment = async (req, res) => {
  const { orderId, cart, userId } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1. Capture PayPal payment
    const request = new checkoutNodeJssdk.orders.OrdersCaptureRequest(orderId);
    request.requestBody({});

    const response = await client.execute(request);

    if (response.result.status !== "COMPLETED") {
      throw new Error("Payment not completed");
    }

    // 2. Recalculate total (DO NOT TRUST FRONTEND)
    let calculatedTotal = 0;

    for (const item of cart.items) {
      const product = await Product.findById(item.productId);

      if (!product) throw new Error("Product not found");

      if (product.stock_quantity < item.quantity) {
        throw new Error("Insufficient stock");
      }

      calculatedTotal += product.price * item.quantity;
    }

    // 3. Create Order
    const newOrder = new Order({
      userId,
      items: cart.items,
      totalAmount: calculatedTotal,
      paymentStatus: "COMPLETED",
      paypalOrderId: orderId
    });

    await newOrder.save({ session });

    // 4. Reduce Stock
    for (const item of cart.items) {
      await Product.findByIdAndUpdate(
        item.productId,
        {
          $inc: { stock_quantity: -item.quantity }
        },
        { session }
      );
    }

    // 5. Commit transaction
    await session.commitTransaction();
    session.endSession();

    res.json({
      success: true,
      message: "Payment successful, order stored",
      order: newOrder
    });

  } catch (error) {
    await session.abortTransaction();
    session.endSession();

    console.error(error);

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};