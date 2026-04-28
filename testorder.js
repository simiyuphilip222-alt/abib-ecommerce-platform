// testOrder.js
const axios = require("axios");
require("dotenv").config();

async function testPayPalOrder() {
  try {
    const { PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET } = process.env;

    // 1️⃣ Get access token
    const tokenRes = await axios({
      method: "post",
      url: "https://api-m.sandbox.paypal.com/v1/oauth2/token",
      auth: { username: PAYPAL_CLIENT_ID, password: PAYPAL_CLIENT_SECRET },
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      data: "grant_type=client_credentials"
    });

    const accessToken = tokenRes.data.access_token;
    console.log("✅ Access token acquired");

    // 2️⃣ Create sandbox order
    const orderRes = await axios({
      method: "post",
      url: "https://api-m.sandbox.paypal.com/v2/checkout/orders",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      data: {
        intent: "CAPTURE",
        purchase_units: [
          { amount: { currency_code: "USD", value: "100.00" } }
        ]
      }
    });

    const orderId = orderRes.data.id;
    console.log("✅ Sandbox Order created:", orderId);

    // 3️⃣ Capture the order
    const captureRes = await axios({
      method: "post",
      url: `https://api-m.sandbox.paypal.com/v2/checkout/orders/${orderId}/capture`,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      }
    });

    console.log("✅ Order Captured:");
    console.log(JSON.stringify(captureRes.data, null, 2));

  } catch (err) {
    console.error("❌ Full error object:", err.response ? err.response.data : err.message);
  }
}

testPayPalOrder();