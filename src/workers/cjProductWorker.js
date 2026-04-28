import { Worker } from "bullmq";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connection } from "../config/redis.js";
import { Product } from "../models/Product.js";
import { logger } from "../utils/logger.js";

dotenv.config();

await mongoose.connect(process.env.MONGO_URI);

function normalize(p) {
  return {
    externalId: p.externalId,

    name: p.name,
    category: p.category,

    description: p.description,

    price: Number(p.price || 0),
    comparePrice: p.comparePrice || null,
    currency: p.currency || "USD",

    images: p.images || [],
    thumbnail: p.thumbnail || p.images?.[0] || "",

    video: p.video || null,

    stock: Number(p.stock || 0),

    shipping: {
      fee: Number(p.shipping?.fee || 0),
      from: p.shipping?.from || null,
      to: p.shipping?.to || null,
    },

    rating: Number(p.rating || 0),
    totalReviews: Number(p.totalReviews || 0),
    soldcount: Number(p.soldcount || 0),

    variants: p.variants || [],

    tags: p.tags || [],

    overview: p.overview || null,

    productInfo: p.productInfo || {},

    source: p.source,
  };
}

const worker = new Worker(
  "cj-products",
  async (job) => {
    const { product } = job.data;

    if (!product?.externalId) {
      throw new Error("Missing externalId");
    }

    const clean = normalize(product);

    await Product.updateOne(
      { externalId: clean.externalId },
      { $set: clean },
      { upsert: true }
    );

    logger.info(`Processed: ${clean.name}`);
  },
  {
    connection,
    concurrency: 5,
  }
);

worker.on("completed", (job) => {
  logger.info(`Job done: ${job.id}`);
});

worker.on("failed", (job, err) => {
  logger.error(`Job failed: ${job?.id} → ${err.message}`);
});

process.on("SIGINT", async () => {
  logger.warn("Shutting down worker...");
  await worker.close();
  process.exit(0);
});

console.log("🚀 CJ Worker running (production mode)");