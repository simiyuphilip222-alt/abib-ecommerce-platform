// imports/importCJProductsOneByOne.js
import mongoose from "mongoose";
import Product from "../models/Product.js";
import dotenv from "dotenv";
import axios from "axios";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;
const PAGE_SIZE = 50;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- Media Folder ----------
const MEDIA_DIR = path.join(__dirname, "../public/media/cj");
if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });

// ---------- Failed Products File ----------
const FAILED_FILE = path.join(__dirname, "failed_products_one_by_one.json");
let failedProducts = [];

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ---------- Helpers ----------
const cleanText = (html) =>
  html?.replace(/<[^>]*>?/gm, "")?.replace(/\s+/g, " ")?.trim() || "";

const generateShortDescription = (text) =>
  text ? text.split(".").slice(0, 2).join(".") + "." : "High quality product.";

const generateTags = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .split(" ")
    .filter((w) => w.length > 3)
    .slice(0, 6);

const getCategory = (name) => {
  const n = name.toLowerCase();
  if (n.includes("phone") || n.includes("usb") || n.includes("charger"))
    return "electronics";
  if (n.includes("kitchen") || n.includes("cook")) return "home";
  if (n.includes("beauty") || n.includes("skin")) return "beauty";
  if (n.includes("fitness") || n.includes("gym")) return "fitness";
  return "accessories";
};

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

async function processSingleProduct(p) {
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

    // Schema validation
    const filteredData = {};
    Object.keys(Product.schema.paths).forEach((key) => {
      if (productData[key] !== undefined) filteredData[key] = productData[key];
    });

    await Product.updateOne(
      { name: productData.name, source: "CJ" },
      { $set: filteredData },
      { upsert: true }
    );

    console.log(`✅ Imported: ${productData.name}`);
  } catch (err) {
    console.error(`❌ Failed: ${p.productNameEn || "Unknown"}`, err.message);
    failedProducts.push({ product: p, error: err.message });
  }
}

// ---------- Main ----------
async function importCJProductsOneByOne() {
  const firstPageData = await fetchCJPage(1);
  const totalProducts = firstPageData.total;
  const totalPages = Math.ceil(totalProducts / PAGE_SIZE);

  console.log(`📦 Total products: ${totalProducts}`);
  console.log(`📄 Total pages: ${totalPages}`);

  for (let page = 1; page <= totalPages; page++) {
    console.log(`\n➡️ Page ${page}/${totalPages}`);
    const { list: products } = await fetchCJPage(page);

    // Import products one by one
    for (const product of products) {
      await processSingleProduct(product);
    }
  }

  // Save failed products
  if (failedProducts.length > 0)
    fs.writeFileSync(FAILED_FILE, JSON.stringify(failedProducts, null, 2));

  console.log("\n🎉 Import completed!");
  await mongoose.disconnect();
}

importCJProductsOneByOne();