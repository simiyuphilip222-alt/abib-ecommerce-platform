const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminOnly");

const { getForecast } = require("../controllers/forecastController");

router.get("/", authMiddleware, adminOnly, getForecast);

module.exports = router;