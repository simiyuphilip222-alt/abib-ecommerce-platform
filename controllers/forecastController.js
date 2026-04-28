const { supabase } = require("../supabaseClient");

// Simple moving average forecast
exports.getForecast = async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from("orders")
      .select("total, created_at")
      .order("created_at", { ascending: true });

    if (error) return res.status(500).json({ message: error.message });

    // Group orders by day
    const salesByDay = {};
    orders.forEach((order) => {
      const day = order.created_at.slice(0, 10); // YYYY-MM-DD
      salesByDay[day] = (salesByDay[day] || 0) + order.total;
    });

    const days = Object.keys(salesByDay);
    const values = Object.values(salesByDay);

    // Simple 3-day moving average forecast
    const forecast = [];
    for (let i = 2; i < values.length; i++) {
      const avg = (values[i] + values[i - 1] + values[i - 2]) / 3;
      forecast.push({ date: days[i + 1] || "Next Day", predictedRevenue: parseFloat(avg.toFixed(2)) });
    }

    res.json({ forecast });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};