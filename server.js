import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import cron from "node-cron";
import path from "path";
import { fileURLToPath } from "url";
import http from "http";
import { Server } from "socket.io";
import helmet from "helmet";

import productRoutes from "./routes/products.js";
import orderRoutes from "./routes/orderRoutes.js";
import customerRoutes from "./routes/customers.js";
import aiRoutes from "./routes/ai.js";
import supplierRoutes from "./routes/suppliers.js";
import adminRoutes from "./routes/admin.js";
import cjRoutes from "./routes/cjRoutes.js";
import analyticsRoutes from "./routes/analytics.js";
import paypalRoutes from "./routes/paypal.js";
import contactRoutes from "./routes/contactRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import tagRoutes from "./routes/tagRoutes.js";

import { trackVisitors } from "./middleware/trackVisitors.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { supplierQueue } from "./queues/supplierQueue.js";

// ===================== INIT =====================
const app = express();
const server = http.createServer(app);

// ===================== SOCKET.IO =====================
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
    credentials: true,
  },
});

export { io };
app.set("io", io);

// ===================== PATH SETUP =====================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===================== CONFIG =====================
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/abib";

// ===================== SECURITY =====================
app.use(helmet());

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));

// ===================== CUSTOM MIDDLEWARE =====================
app.use(trackVisitors);

// ===================== STATIC FILES =====================
app.use(
  "/media/images",
  express.static(path.join(__dirname, "downloads/images"))
);

app.use(
  "/media/videos",
  express.static(path.join(__dirname, "downloads/videos"))
);

// ===================== HEALTH CHECK =====================
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    port: PORT,
    timestamp: new Date().toISOString(),
  });
});

// ===================== DATABASE =====================
mongoose
  .connect(MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

// ===================== ROUTES =====================
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/cj", cjRoutes);
app.use("/api/paypal", paypalRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/tags", tagRoutes);
app.use("/api/analytics", analyticsRoutes);

// ===================== SOCKET EVENTS =====================
io.on("connection", (socket) => {
  console.log("Admin connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("Admin disconnected:", socket.id);
  });
});

// ===================== CRON JOB =====================
cron.schedule("*/30 * * * *", async () => {
  try {
    await supplierQueue.add("supplier-sync", {
      triggeredAt: new Date(),
    });

    console.log("Supplier sync job added");

    io.emit("system_event", {
      type: "SUPPLIER_SYNC",
      message: "Supplier sync triggered",
      time: new Date(),
    });
  } catch (error) {
    console.error("Failed to queue supplier sync:", error);
  }
});

// ===================== ERROR HANDLERS =====================
app.use(notFoundHandler);
app.use(errorHandler);

// ===================== START SERVER =====================
server.listen(PORT, () => {
  console.log(`🚀 ABIB backend running on port ${PORT}`);
});