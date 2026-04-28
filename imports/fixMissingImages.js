// imports/fixMissingImages.js
import mongoose from "mongoose";
import Product from "../models/Product.js";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import axios from "axios";

dotenv.config();

const DOWNLOAD_DIR = "./downloads";
const IMAGE_DIR = path.join(DOWNLOAD_DIR, "images");
if (!fs.existsSync(IMAGE_DIR)) fs.mkdirSync(IMAGE_DIR, { recursive: true });

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ---------- Helper: Download a single image ----------
async function downloadImage(url) {
  if (!url) return null;
  const filename = path.basename(url.split("?")[0]);
  const filepath = path.join(IMAGE_DIR, filename);
  if (fs.existsSync(filepath)) return filepath;

  try {
    const response = await axios.get(url, { responseType: "stream" });
    const writer = fs.createWriteStream(filepath);
    response.data.pipe(writer);
    await new Promise((resolve, reject) => {
      writer.on("finish", resolve);
      writer.on("error", reject);
    });
    return filepath;
  } catch (err) {
    console.error(`❌ Failed to download ${url}: ${err.message}`);
    return null;
  }
}

// ---------- Main: Fix missing main images ----------
async function fixMissingImages() {
  const products = await Product.find({ $or: [{ mainImage: null }, { mainImage: "" }] });
  console.log(`Found ${products.length} products with missing mainImage.`);

  for (const p of products) {
    let updatedMainImage = null;

    // 1️⃣ Use first existing image in `images` array
    if (Array.isArray(p.images) && p.images.length > 0) {
      updatedMainImage = p.images[0];
    }

    // 2️⃣ If no image exists, try downloading from original image URLs
    if (!updatedMainImage && p.originalImages && Array.isArray(p.originalImages)) {
      for (const url of p.originalImages) {
        const downloaded = await downloadImage(url);
        if (downloaded) {
          updatedMainImage = downloaded;
          break;
        }
      }
    }

    // 3️⃣ Update MongoDB
    if (updatedMainImage) {
      p.mainImage = updatedMainImage;
      await p.save();
      console.log(`✅ Updated mainImage for: ${p.name}`);
    } else {
      console.log(`⚠️ Still missing image for: ${p.name}`);
    }
  }

  console.log("\n🎉 All missing main images processed!");
  await mongoose.disconnect();
}

fixMissingImages();