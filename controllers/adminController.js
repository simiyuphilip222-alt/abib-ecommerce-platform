const { supabase } = require("../supabaseClient");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// ==============================
// ADMIN LOGIN
// ==============================
exports.adminLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1️⃣ Validate input
    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    // 2️⃣ Check if Supabase client exists
    if (!supabase) {
      return res.status(500).json({
        message: "Database connection not initialized",
      });
    }

    // 3️⃣ Get admin from database
    const { data: admin, error } = await supabase
      .from("admins")
      .select("*")
      .eq("email", email)
      .single();

    if (error || !admin) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    // 4️⃣ Compare password
    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    // 5️⃣ Generate JWT token
    const token = jwt.sign(
      {
        id: admin.id,
        role: "admin",
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // 6️⃣ Send response
    res.status(200).json({
      message: "Login successful",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
      },
    });
  } catch (err) {
    console.error("Admin Login Error:", err);
    res.status(500).json({
      message: "Server error",
    });
  }
};