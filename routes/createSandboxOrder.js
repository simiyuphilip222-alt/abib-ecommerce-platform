// routes/createSandboxOrder.js
const checkoutNodeJssdk = require('@paypal/checkout-server-sdk');
const paypalClient = require('../paypalClient'); // your existing PayPal client

/**
 * Create a PayPal sandbox order automatically
 * @param {Array} items - list of { product_id, quantity, price }
 * @returns {Promise<string>} - Returns PayPal Order ID
 */
async function createSandboxOrder(items) {
  // Calculate total
  const totalAmount = items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2);

  // Build purchase units
  const purchase_units = [
    {
      amount: {
        currency_code: 'USD',
        value: totalAmount
      }
    }
  ];

  const request = new checkoutNodeJssdk.orders.OrdersCreateRequest();
  request.prefer('return=representation');
  request.requestBody({
    intent: 'CAPTURE',
    purchase_units
  });

  try {
    const order = await paypalClient.execute(request);
    return order.result.id; // Sandbox Order ID
  } catch (err) {
    console.error('Failed to create sandbox PayPal order:', err);
    throw err;
  }
}

module.exports = { createSandboxOrder };