import crypto from "crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";

import User from "../models/User.js";
import { sendEmail } from "../utils/sendEmail.js";
import {
  resetPasswordEmail,
  verifyEmail as verifyEmailTemplate,
  welcomeEmail,
} from "../utils/emails/index.js";

const APP_ORIGIN =
  process.env.CLIENT_ORIGIN || process.env.APP_URL || "http://localhost:3000";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ---------------- HELPERS ----------------
const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const signToken = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

const buildAuthResponse = (user) => ({
  token: signToken(user),
  user: {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    avatar: user.avatar,
  },
});

const maybeExposeLink = (key, value) =>
  process.env.NODE_ENV === "production" ? {} : { [key]: value };

const strongPasswordRule =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,}$/;

// ---------------- VERIFY EMAIL ----------------
export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    const user = await User.findOne({
      verificationToken: hashToken(token),
      verificationTokenExpires: { $gt: Date.now() }, // ✅ FIXED
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid or expired token" });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined; // ✅ FIXED

    await user.save();

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      await sendEmail(
        user.email,
        "Welcome to ABIB",
        welcomeEmail(user.name, APP_ORIGIN)
      );
    }

    res.json({ message: "Email verified successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ---------------- CURRENT USER ----------------
export const getCurrentUser = async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      isVerified: req.user.isVerified,
      avatar: req.user.avatar,
    },
  });
};

// ---------------- REGISTER ----------------
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email, and password are required",
      });
    }

    if (!strongPasswordRule.test(password)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and include uppercase, lowercase, and a special character",
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "User already exists" });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const verificationUrl = `${APP_ORIGIN}/verify/${rawToken}`;

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 12),
      verificationToken: hashToken(rawToken),
      verificationTokenExpires: Date.now() + 3600000, // ✅ FIXED
    });

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      await sendEmail(
        user.email,
        "Verify your ABIB account",
        verifyEmailTemplate(user.name, verificationUrl)
      );
    }

    res.status(201).json({
      message: "User created. Verify email.",
      ...maybeExposeLink("verificationUrl", verificationUrl),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ---------------- LOGIN ----------------
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select("+password");

    if (!user || !user.password) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (!user.isVerified) {
      return res.status(400).json({ message: "Verify your email first" });
    }

    res.json(buildAuthResponse(user));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ---------------- GOOGLE AUTH ----------------
export const googleAuth = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ message: "No token provided" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    const {
      email,
      name,
      picture,
      sub: googleId,
    } = payload;

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        name: name || "Google User",
        email,
        googleId,
        avatar: picture,
        isVerified: true,
      });
    } else {
      if (!user.googleId) {
        user.googleId = googleId;
      }

      if (!user.avatar && picture) {
        user.avatar = picture;
      }

      if (!user.isVerified) {
        user.isVerified = true;
      }

      await user.save();
    }

    res.json(buildAuthResponse(user));
  } catch (err) {
    console.error(err);
    res.status(401).json({ message: "Google authentication failed" });
  }
};

// ---------------- FORGOT PASSWORD ----------------
export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.json({
        message: "If account exists, reset link sent",
      });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const resetUrl = `${APP_ORIGIN}/reset/${rawToken}`;

    user.resetPasswordToken = hashToken(rawToken); // ✅ FIXED
    user.resetPasswordExpires = Date.now() + 3600000; // ✅ FIXED
    await user.save();

    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      await sendEmail(
        user.email,
        "Reset your password",
        resetPasswordEmail(user.name, resetUrl)
      );
    }

    res.json({
      message: "If account exists, reset link sent",
      ...maybeExposeLink("resetUrl", resetUrl),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ---------------- RESET PASSWORD ----------------
export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!strongPasswordRule.test(password || "")) {
      return res.status(400).json({
        message: "Weak password",
      });
    }

    const user = await User.findOne({
      resetPasswordToken: hashToken(token), // ✅ FIXED
      resetPasswordExpires: { $gt: Date.now() }, // ✅ FIXED
    });

    if (!user) {
      return res.status(400).json({ message: "Invalid/expired token" });
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();

    res.json({ message: "Password updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};