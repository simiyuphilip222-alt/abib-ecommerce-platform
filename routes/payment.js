const express = require('express');
const paypalClient = require('../paypalClient');
const checkoutNodeJssdk = require('@paypal/checkout-server-sdk');
const supabase = require('../supabaseClient');
const { createOrder } = require('./orders');

const router = express.Router();

// Create PayPal order
router.post('/create-order', async (req, res) => {
  const { totalAmount } = req.body;
  if (!totalAmount) return res.status(400).json({ message: 'Total amount is required' });

  const request = new checkoutNodeJssdk.orders.OrdersCreateRequest();
  request.prefer("return=representation");
  request.requestBody({
    intent: 'CAPTURE',
    purchase_units: [{ amount: { currency_code: 'USD', value: totalAmount.toString() } }]
  });

  try {
    const order = await paypalClient.execute(request);
    res.json({ orderID: order.result.id, links: order.result.links });
  } catch (err) {
    console.error('PayPal create order error:', err);
    res.status(500).json({ message: 'Failed to create PayPal order', error: err });
  }
});

// Capture PayPal order & insert in Supabase
router.post('/capture-order', async (req, res) => {
  const { orderID, userAccessToken, totalAmount } = req.body;
  if (!orderID || !userAccessToken) return res.status(400).json({ message: 'orderID and userAccessToken are required' });

  const request = new checkoutNodeJssdk.orders.OrdersCaptureRequest(orderID);
  request.requestBody({});

  try {
    const capture = await paypalClient.execute(request);
    console.log('PayPal payment captured:', capture.result);

    // Insert order in Supabase
    const orderData = await createOrder(userAccessToken, totalAmount, 'paid');

    res.json({ message: 'Payment captured and order created', order: orderData, capture: capture.result });
  } catch (err) {
    console.error('PayPal capture error:', err);
    res.status(500).json({ message: 'Failed to capture PayPal order', error: err });
  }
});

module.exports = router;