import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    phone: {
      type: String,
      trim: true,
    },

    // 🔐 PASSWORD (only for normal signup)
    password: {
      type: String,
      minlength: 6,
      select: false,
    },

    // 🔐 GOOGLE AUTH
    googleId: {
      type: String,
    },

    avatar: {
      type: String,
    },

    // 🔐 EMAIL VERIFIED
    isVerified: {
      type: Boolean,
      default: false,
    },

    // 🔐 ROLE SYSTEM
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    // 🔐 EMAIL VERIFICATION
    verificationToken: String,
    verificationTokenExpires: Date,

    // 🔐 PASSWORD RESET
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);