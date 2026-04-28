import express from "express";
import {
  forgotPassword,
  getCurrentUser,
  loginUser,
  registerUser,
  resetPassword,
  verifyEmail,
  googleAuth, // ✅ ADD THIS
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// 🔐 NORMAL AUTH
router.post("/register", registerUser);
router.post("/login", loginUser);

// 🔐 GOOGLE AUTH (NEW)
router.post("/google", googleAuth);

// 🔐 EMAIL VERIFICATION
router.get("/verify/:token", verifyEmail);

// 🔐 PASSWORD RESET
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

// 🔐 CURRENT USER
router.get("/me", protect, getCurrentUser);

export default router;