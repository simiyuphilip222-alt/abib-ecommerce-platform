// scripts/translateProducts.js

import mongoose from "mongoose";
import dotenv from "dotenv";
import Product from "../models/Product.js";
import axios from "axios";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

const BATCH_SIZE = 10;
const DELAY = 500;

async function connectDB() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ DB error:", err.message);
    process.exit(1);
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ✅ safer translate
async function translate(text) {
  if (!text || typeof text !== "string") return "";

  try {
    const res = await axios.post(
      "https://libretranslate.de/translate",
      {
        q: text,
        source: "auto",
        target: "en",
        format: "text",
      },
      { timeout: 5000 } // prevent hanging
    );

    return res.data?.translatedText || text;
  } catch (err) {
    console.log("⚠️ API failed:", err.message);
    return text;
  }
}

async function run() {
  await connectDB();

  console.log("🌍 Starting translation job...");

  while (true) {
    const products = await Product.find({
      translated: { $ne: true },
      failedTranslation: { $ne: true }, // ✅ NEW
    }).limit(BATCH_SIZE);

    if (!products.length) {
      console.log("🎉 Done (no more valid products)");
      break;
    }

    console.log(`📦 Processing ${products.length} products...`);

    for (const p of products) {
      try {
        if (!p.name && !p.description) {
          throw new Error("Empty product data");
        }

        const newName = await translate(p.name);
        const newDesc = await translate(p.description);

        p.name = newName || p.name;
        p.description = newDesc || p.description;
        p.translated = true;

        await p.save();

        console.log(`✅ Translated: ${p._id}`);

        await sleep(DELAY);
      } catch (err) {
        console.log(`❌ Failed: ${p._id}`);
        console.log("   ↳ Reason:", err.message);

        // ✅ mark as failed so it's skipped next time
        p.failedTranslation = true;
        await p.save();
      }
    }
  }

  console.log("🚀 Translation script finished");
  process.exit();
}

run();