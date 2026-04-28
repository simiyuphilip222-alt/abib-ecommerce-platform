const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminOnly");

const { adminLogin } = require("../controllers/adminController");
const { getRevenue, listOrders } = require("../controllers/adminDashboard");

// Public login
router.post("/login", adminLogin);

// Protected routes
router.get("/dashboard", authMiddleware, adminOnly, (req, res) => {
  res.json({ message: `Welcome Admin ${req.admin.id}` });
});
router.get("/revenue", authMiddleware, adminOnly, getRevenue);
router.get("/orders", authMiddleware, adminOnly, listOrders);

module.exports = router;