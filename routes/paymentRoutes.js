const express = require("express");
const router = express.Router();
const { capturePayment } = require("../controllers/paymentController");

router.post("/capture", capturePayment);

module.exports = router;