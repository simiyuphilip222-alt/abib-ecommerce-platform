// tests/testCheckout.js

require('dotenv').config();

const request = require('supertest');
const { createClient } = require('@supabase/supabase-js');
const checkoutNodeJssdk = require('@paypal/checkout-server-sdk');

const app = require('../index'); // Express app
const paypalClient = require('../paypalClient'); // Your PayPal client setup

// Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// -----------------------------
// Create PayPal Sandbox Order
// -----------------------------
async function createSandboxOrder(items) {
  const totalAmount = items
    .reduce((sum, item) => sum + item.price * item.quantity, 0)
    .toFixed(2);

  const requestOrder = new checkoutNodeJssdk.orders.OrdersCreateRequest();
  requestOrder.prefer('return=representation');

  requestOrder.requestBody({
    intent: 'CAPTURE',
    purchase_units: [
      {
        amount: {
          currency_code: 'USD',
          value: totalAmount
        }
      }
    ]
  });

  const order = await paypalClient.execute(requestOrder);
  return order.result.id;
}

// -----------------------------
// Main Test
// -----------------------------
async function runTest() {
  try {
    console.log('--- ABIB Checkout Test Started ---');

    // 1️⃣ Get test user
    const { data: users, error: userError } =
      await supabase.from('users').select('*').limit(1);

    if (userError) throw new Error(userError.message);
    if (!users || users.length === 0)
      throw new Error('No users found in Supabase');

    const testUser = users[0];
    console.log('Test user ID:', testUser.id);

    // 2️⃣ Prepare items (your real product ID)
    const items = [
      {
        product_id: '69a8a0f8-96c0-48d0-8cab-46693a10ac00',
        quantity: 1,
        price: 10
      }
    ];

    // 3️⃣ Create sandbox PayPal order automatically
    const orderID = await createSandboxOrder(items);
    console.log('Created Sandbox Order ID:', orderID);

    // 4️⃣ Call your capture endpoint
    const response = await request(app)
      .post('/api/capture-order')
      .send({
        orderID,
        userAccessToken: testUser.id,
        items
      });

    console.log('Checkout response:', response.body);

  } catch (err) {
    console.error('Test failed:', err.message);
  }
}

runTest();