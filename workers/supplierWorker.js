// workers/supplierWorker.js

import { Worker } from "bullmq";
import IORedis from "ioredis";
import dotenv from "dotenv";
import mongoose from "mongoose";

import { updateSupplierData } from "../services/supplierMonitor.js";

dotenv.config();

// ---------------- REDIS CONNECTION ----------------
const connection = new IORedis({
  maxRetriesPerRequest: null, // required for BullMQ stability
});

// ---------------- MONGODB ----------------
const MONGO_URI = process.env.MONGO_URI;

async function connectDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Worker MongoDB connected");
  } catch (err) {
    console.error("❌ Worker DB connection failed:", err.message);
    process.exit(1);
  }
}

// ---------------- WORKER ----------------
async function startWorker() {
  await connectDB();

  const worker = new Worker(
    "supplier-sync",
    async (job) => {
      console.log("🚀 Processing supplier sync job...");
      console.log(`🧾 Job ID: ${job.id}`);

      try {
        await updateSupplierData();

        console.log("✅ Supplier sync completed successfully");
        return { success: true };

      } catch (err) {
        console.error("❌ Worker job failed:", err.message);
        throw err; // important for retry system
      }
    },
    {
      connection,
      concurrency: 1, // 🔥 VERY IMPORTANT (prevents overload)
    }
  );

  // ---------------- EVENTS ----------------
  worker.on("completed", (job) => {
    console.log(`🎉 Job ${job.id} completed`);
  });

  worker.on("failed", (job, err) => {
    console.error(`❌ Job ${job?.id} failed:`, err.message);
  });

  worker.on("error", (err) => {
    console.error("❌ Worker error:", err);
  });

  console.log("👷 Supplier worker is running...");
}

startWorker();