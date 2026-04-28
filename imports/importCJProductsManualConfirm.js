// imports/importCJProductsManualConfirm.js

import mongoose from "mongoose";
import Product from "../models/Product.js";
import dotenv from "dotenv";
import axios from "axios";
import fs from "fs";
import path from "path";
import readline from "readline";
import { fileURLToPath } from "url";

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;
const PAGE_SIZE = 50;
const INCREMENTAL_IMPORT = true;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- Media Folder ----------
const MEDIA_DIR = path.join(__dirname, "../public/media/cj");
if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });

// ---------- Failed Products File ----------
const FAILED_FILE = path.join(__dirname, "failed_products.json");
let failedProducts = [];

// Fix model overwrite in dev
if (mongoose.models.Product) delete mongoose.models.Product;

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ---------- Clean old CJ products ----------
if (!INCREMENTAL_IMPORT) {
  await Product.deleteMany({ source: "CJ" });
  console.log("🧹 Old CJ products cleared");
}

// ---------- Helpers ----------
function cleanText(html) {
  return html?.replace(/<[^>]*>?/gm, "")?.replace(/\s+/g, " ")?.trim() || "";
}

function generateShortDescription(text) {
  if (!text) return "High quality product.";
  return text.split(".").slice(0, 2).join(".") + ".";
}

function generateTags(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .split(" ")
    .filter((w) => w.length > 3)
    .slice(0, 6);
}

function getCategory(name) {
  const n = name.toLowerCase();
  if (n.includes("phone") || n.includes("usb") || n.includes("charger")) return "electronics";
  if (n.includes("kitchen") || n.includes("cook")) return "home";
  if (n.includes("beauty") || n.includes("skin")) return "beauty";
  if (n.includes("fitness") || n.includes("gym")) return "fitness";
  return "accessories";
}

async function downloadMedia(url, folder, type = "image") {
  if (!url) return null;

  try {
    const fileName = path.basename(url.split("?")[0]);
    const filePath = path.join(folder, fileName);

    if (!fs.existsSync(filePath)) {
      const response = await axios.get(url, { responseType: "stream" });
      const writer = fs.createWriteStream(filePath);
      response.data.pipe(writer);
      await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
      });
    }

    return `/media/cj/${fileName}`;
  } catch (err) {
    console.error(`❌ Failed to download ${type}: ${url}`);
    return null;
  }
}

// ---------- Fetch CJ Products ----------
async function fetchCJPage(pageNum, retries = 3) {
  try {
    const res = await axios.get(
      "https://developers.cjdropshipping.com/api2.0/v1/product/list",
      {
        headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
        params: { pageNum, pageSize: PAGE_SIZE },
      }
    );

    const list = res?.data?.data?.list || [];
    const total = res?.data?.data?.total || list.length;

    return { list, total };
  } catch (err) {
    if (retries > 0) {
      console.log(`⚠️ Retry page ${pageNum}...`);
      await new Promise((r) => setTimeout(r, 2000));
      return fetchCJPage(pageNum, retries - 1);
    }

    console.error(`❌ Failed page ${pageNum}: ${err.message}`);
    return { list: [], total: 0 };
  }
}

// ---------- Manual confirmation readline ----------
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

// ---------- Process Products ----------
async function processProducts(products) {
  for (const p of products) {
    try {
      const images = Array.isArray(p.productImages) ? p.productImages : [];
      const localImages = [];

      for (const img of images) {
        const localPath = await downloadMedia(img, MEDIA_DIR, "image");
        if (localPath) localImages.push(localPath);
      }

      const videoUrls = p.videoUrl ? [p.videoUrl] : [];
      const localVideos = [];

      for (const vid of videoUrls) {
        const localPath = await downloadMedia(vid, MEDIA_DIR, "video");
        if (localPath) localVideos.push(localPath);
      }

      const mainImage = localImages[0] || null;

      const cleanDescription = cleanText(p.productDescEn || "");
      const shortDescription = generateShortDescription(cleanDescription);

      const price = parseFloat(p.sellPrice || 10);

      const productData = {
        name: p.productNameEn || "Unknown Product",
        shortDescription,
        description: cleanDescription,
        price,
        comparePrice: parseFloat((price * 1.3).toFixed(2)),
        category: getCategory(p.productNameEn || ""),
        images: localImages,
        mainImage,
        videos: localVideos,
        stock: Math.floor(Math.random() * 100) + 20,
        rating: parseFloat((Math.random() * (5 - 4) + 4).toFixed(1)),
        numReviews: Math.floor(Math.random() * 1000) + 50,
        tags: generateTags(p.productNameEn || ""),
        brand: "Generic",
        source: "CJ",
        lastCheckedUTC: new Date(),
      };

      // Filter only schema fields
      const schemaFields = Object.keys(Product.schema.paths);
      const filteredData = {};
      for (const key of schemaFields) {
        if (productData[key] !== undefined) filteredData[key] = productData[key];
      }

      // ---------- Display product info ----------
      console.log("\n---------------------------");
      console.log(`Product: ${productData.name}`);
      console.log(`Price: ${productData.price}`);
      console.log(`Category: ${productData.category || "undefined"}`);
      console.log(`Tags: ${productData.tags?.join(", ") || ""}`);
      console.log("---------------------------");

      // Ask user confirmation
      const answer = await ask("Import this product? (y/n): ");
      if (answer.toLowerCase() === "y") {
        await Product.updateOne(
          { name: filteredData.name },
          { $set: filteredData },
          { upsert: true }
        );
        console.log(`✅ Imported: ${filteredData.name}`);
      } else {
        console.log(`⏩ Skipped: ${filteredData.name}`);
      }
    } catch (err) {
      console.error(`❌ Error: ${p.productNameEn}`, err.message);
      failedProducts.push({ product: p });
    }
  }
}

// ---------- Retry Failed ----------
async function retryFailedProducts(retries = 2) {
  if (!failedProducts.length) return;
  console.log(`\n🔄 Retrying ${failedProducts.length} failed products...`);
  const retryList = [...failedProducts];
  failedProducts = [];

  for (let attempt = 1; attempt <= retries; attempt++) {
    console.log(`Attempt ${attempt}/${retries}`);
    await processProducts(retryList);
    if (!failedProducts.length) break;
    console.log(`Retry failed count: ${failedProducts.length}`);
  }

  if (failedProducts.length > 0)
    fs.writeFileSync(FAILED_FILE, JSON.stringify(failedProducts, null, 2));

  console.log("🔄 Finished retrying failed products.");
}

// ---------- Main ----------
async function importAllCJProducts() {
  const firstPageData = await fetchCJPage(1);
  const totalProducts = firstPageData.total;
  const totalPages = Math.ceil(totalProducts / PAGE_SIZE);

  console.log(`📦 Total products: ${totalProducts}`);
  console.log(`📄 Total pages: ${totalPages}`);

  for (let page = 1; page <= totalPages; page++) {
    console.log(`\n➡️ Page ${page}/${totalPages}`);
    const { list: products } = await fetchCJPage(page);
    await processProducts(products);
  }

  await retryFailedProducts();
  console.log("\n🎉 Import completed successfully!");
  rl.close();
  await mongoose.disconnect();
}

importAllCJProducts();