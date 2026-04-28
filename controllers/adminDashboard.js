const { supabase } = require("../supabaseClient");

exports.getRevenue = async (req, res) => {
  try {
    const { data: orders, error } = await supabase.from("orders").select("*");
    if (error) return res.status(500).json({ message: error.message });

    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = orders.length;

    res.json({ totalRevenue, totalOrders });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.listOrders = async (req, res) => {
  try {
    const { data: orders, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) return res.status(500).json({ message: error.message });
    res.json(orders);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};