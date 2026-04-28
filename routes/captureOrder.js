app.post("/capture-order", async (req, res) => {
  try {
    const { orderID, user_id, items, total_amount } = req.body;
    if (!orderID) return res.status(400).json({ error: "Missing orderID" });

    const accessToken = await generateAccessToken();

    const response = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderID}/capture`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` }
    });

    const data = await response.json();
    if (!response.ok) return res.status(500).json(data);

    // Save order
    const orderResult = await pool.query(
      `INSERT INTO orders (user_id, total_amount, status, paypal_capture_id, created_at)
       VALUES ($1, $2, $3, $4, NOW()) RETURNING id`,
      [user_id, total_amount, data.status, orderID]
    );

    const newOrderId = orderResult.rows[0].id;

    // Save each item
    const itemPromises = items.map(item => 
      pool.query(
        `INSERT INTO order_items (order_id, product_id, quantity, price) VALUES ($1, $2, $3, $4)`,
        [newOrderId, item.id, item.quantity, item.price]
      )
    );
    await Promise.all(itemPromises);

    res.json({ message: "Order and items saved successfully", data });

  } catch (error) {
    console.error("Capture Exception:", error);
    res.status(500).json({ error: "Server error" });
  }
});