// imports/importCJProductsClean.js

import mongoose from "mongoose";
import axios from "axios";
import dotenv from "dotenv";
import PQueue from "p-queue";
import fs from "fs";
import path from "path";
import Product from "../models/Product.js";
import cliProgress from "cli-progress";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;
const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;

const PAGE_SIZE = 50;
const MAX_PAGES = 1000;

const DOWNLOAD_DIR = path.join("./Downloads");
const IMAGE_DIR = path.join(DOWNLOAD_DIR, "images");
const VIDEO_DIR = path.join(DOWNLOAD_DIR, "videos");
const STATE_FILE = path.join(DOWNLOAD_DIR, "import_state.json");

// Ensure folders exist
[DOWNLOAD_DIR, IMAGE_DIR, VIDEO_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// CJ API queue (STRICT LIMIT: 1 req/sec)
const apiQueue = new PQueue({ concurrency: 1, interval: 1000, intervalCap: 1 });

// Download queue (parallel allowed)
const downloadQueue = new PQueue({ concurrency: 5 });

async function connectDB() {
  await mongoose.connect(MONGO_URI);
  console.log("✅ MongoDB connected");
}

async function withRetry(fn, retries = 5, delay = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (err) {
      const status = err?.response?.status;

      if (status === 429) {
        console.log("⚠️ Rate limit hit, waiting...");
        await new Promise(res => setTimeout(res, 2000));
      } else {
        if (i === retries - 1) throw err;
        console.log(`⚠️ Retry ${i + 1}`);
        await new Promise(res => setTimeout(res, delay));
        delay *= 1.5;
      }
    }
  }
}

// ---------------- CJ API ----------------

async function fetchCJProducts(page) {
  return apiQueue.add(() =>
    withRetry(async () => {
      const res = await axios.get(
        "https://developers.cjdropshipping.com/api2.0/v1/product/list",
        {
          headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
          params: { pageNum: page, pageSize: PAGE_SIZE }
        }
      );
      return res?.data?.data?.list || [];
    })
  );
}

async function getCJVariants(productId) {
  return apiQueue.add(() =>
    withRetry(async () => {
      const res = await axios.get(
        "https://developers.cjdropshipping.com/api2.0/v1/product/variant/queryByProductId",
        {
          headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
          params: { pid: productId }
        }
      );
      return res?.data?.data?.length ? res.data.data : null;
    }).catch(() => null)
  );
}

async function getCJShipping(productId) {
  return apiQueue.add(() =>
    withRetry(async () => {
      const res = await axios.post(
        "https://developers.cjdropshipping.com/api2.0/v1/logistic/freightCalculate",
        { productId, quantity: 1, countryCode: "KE" },
        {
          headers: {
            "CJ-Access-Token": CJ_ACCESS_TOKEN,
            "Content-Type": "application/json"
          }
        }
      );

      const data = res?.data?.data || [];
      const valid = data.filter(d => d.logisticFreight != null);

      if (!valid.length) return null;

      const best = valid.sort((a, b) => a.logisticFreight - b.logisticFreight)[0];

      return {
        estimatedTime: best.logisticName,
        cost: parseFloat(best.logisticFreight)
      };
    }).catch(() => null)
  );
}

// ---------------- DOWNLOADS ----------------

async function downloadFile(url, folder) {
  if (!url) return null;

  return downloadQueue.add(async () => {
    try {
      const fileName = url.split("/").pop().split("?")[0];
      const filePath = path.join(folder, fileName);

      if (fs.existsSync(filePath)) return filePath;

      const writer = fs.createWriteStream(filePath);
      const response = await axios({ url, method: "GET", responseType: "stream" });

      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on("finish", () => resolve(filePath));
        writer.on("error", reject);
      });
    } catch {
      return null;
    }
  });
}

// ---------------- HELPERS ----------------

function extractImages(item) {
  let images = [];

  if (item.productImage) images.push(item.productImage);
  if (item.productImageList) {
    images = images.concat(item.productImageList.split(","));
  }

  images = [...new Set(images)];

  while (images.length > 0 && images.length < 6) {
    images.push(images[0]);
  }

  return images.slice(0, 6);
}

function formatVariants(variants) {
  if (!variants) return null;

  return variants.map(v => ({
    sku: v.sku || v.variantSku || "",
    price: parseFloat(
      (parseFloat(v.sellPrice || v.variantSellPrice || 0) * 1.3).toFixed(2)
    ),
    stock: v.stock || v.variantStock || 0,
    variantKey: v.variantKey || v.variantName || "",
    image: v.variantImage || ""
  }));
}

function generateTags(item, rawName) {
  let tags = [];

  if (rawName) {
    tags = tags.concat(
      rawName
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(" ")
        .filter(word => word.length > 3)
    );
  }

  if (item.categoryName) tags.push(item.categoryName.toLowerCase());
  if (item.brand) tags.push(item.brand.toLowerCase());

  return [...new Set(tags)].slice(0, 10);
}

function calculatePrice(basePrice, shippingCost = 0) {
  const price = parseFloat(basePrice) || 0;
  return parseFloat((price * 1.3 + shippingCost).toFixed(2));
}

// ---------------- STATE ----------------

function saveState(page) {
  fs.writeFileSync(STATE_FILE, JSON.stringify({ lastPage: page }), "utf-8");
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) return 1;

  try {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
    return state.lastPage || 1;
  } catch {
    return 1;
  }
}

// ---------------- MAIN ----------------

async function importProducts() {
  await connectDB();

  console.log("🧹 Clearing old CJ products...");
  await Product.deleteMany({ source: "CJ" });

  const startPage = loadState();
  console.log(`▶ Resuming import from page ${startPage}`);

  const pageBar = new cliProgress.SingleBar({}, cliProgress.Presets.shades_classic);
  pageBar.start(MAX_PAGES, startPage - 1);

  for (let page = startPage; page <= MAX_PAGES; page++) {
    pageBar.update(page);

    const products = await fetchCJProducts(page);
    if (!products.length) break;

    const productPromises = products.map(async (item) => {
      try {
        const rawName =
          item.productNameEn || item.productName || "Unnamed Product";

        const [variantsRaw, shipping] = await Promise.all([
          getCJVariants(item.pid),
          getCJShipping(item.pid)
        ]);

        const variants = formatVariants(variantsRaw);
        const images = extractImages(item);

        const downloadedImages = await Promise.all(
          images.map(img => downloadFile(img, IMAGE_DIR))
        );

        const videoFile = item.videoUrl
          ? await downloadFile(item.videoUrl, VIDEO_DIR)
          : null;

        const productData = {
          name: rawName,
          images: downloadedImages.filter(Boolean),
          image: downloadedImages[0] || null,
          video: videoFile,

          price: calculatePrice(item.sellPrice, shipping?.cost || 0),
          currency: "USD",

          longDescription:
            item.description || item.productDesc || rawName,

          category:
            item.categoryName || item.category || "Uncategorized",

          brand: item.brand || item.vendorName || "CJ Supplier",
          supplier: "CJ Dropshipping",

          tags: generateTags(item, rawName),

          shippingCost: shipping?.cost || null,
          shipping,

          variants,

          source: "CJ"
        };

        await Product.updateOne(
          { name: rawName },
          { $set: productData },
          { upsert: true }
        );

        console.log(`✅ ${rawName}`);
      } catch (err) {
        console.log(`❌ Failed: ${item.productName || "Unnamed Product"}`);
      }
    });

    await Promise.all(productPromises);
    saveState(page);
  }

  pageBar.stop();
  console.log("🎉 Import completed");
  process.exit();
}

importProducts();