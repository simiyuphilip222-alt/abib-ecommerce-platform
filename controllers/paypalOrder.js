const express = require("express");
const fetch = require("node-fetch");
const supabase = require("../config/supabase");

const router = express.Router();

// ===============================
// 🔐 Get PayPal Access Token
// ===============================
async function getAccessToken() {
  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_SECRET}`
  ).toString("base64");

  const response = await fetch(
    "https://api-m.sandbox.paypal.com/v1/oauth2/token",
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    }
  );

  const data = await response.json();
  return data.access_token;
}

// ===============================
// 🛒 Create Order
// ===============================
router.post("/create-order", async (req, res) => {
  try {
    const { amount } = req.body;

    const accessToken = await getAccessToken();

    const response = await fetch(
      "https://api-m.sandbox.paypal.com/v2/checkout/orders",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              amount: {
                currency_code: "USD",
                value: amount,
              },
            },
          ],
        }),
      }
    );

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Create order error:", error);
    res.status(500).json({ error: "Create order failed" });
  }
});

// ===============================
// 💰 Capture Order + Save to DB
// ===============================
router.post("/capture-order", async (req, res) => {
  try {
    const { orderID, user_id, product_id } = req.body;

    const accessToken = await getAccessToken();

    const response = await fetch(
      `https://api-m.sandbox.paypal.com/v2/checkout/orders/${orderID}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    const captureData = await response.json();

    if (captureData.status !== "COMPLETED") {
      return res.status(400).json({ error: "Payment not completed" });
    }

    const amount =
      captureData.purchase_units[0].payments.captures[0].amount.value;

    // 🔽 Insert into Supabase
    const { data, error } = await supabase
      .from("orders")
      .insert([
        {
          user_id,
          product_id,
          amount,
          status: "paid",
        },
      ]);

    if (error) {
      console.error("Supabase insert error:", error);
      return res.status(500).json({ error: "Database insert failed" });
    }

    res.json({
      message: "Payment captured and order saved",
      order: data,
    });
  } catch (error) {
    console.error("Capture error:", error);
    res.status(500).json({ error: "Capture failed" });
  }
});

module.exports = router;