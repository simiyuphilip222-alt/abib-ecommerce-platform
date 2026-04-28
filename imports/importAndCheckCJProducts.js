// imports/importAndCheckCJProducts.js
import mongoose from "mongoose";
import Product from "../models/Product.js";
import dotenv from "dotenv";
import axios from "axios";
import fs from "fs";
import path from "path";
import cliProgress from "cli-progress";
import { DateTime } from "luxon";
import { Parser } from "json2csv";

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;
const PAGE_SIZE = 100;
const BULK_SIZE = 500;
const MAX_PARALLEL_DOWNLOADS = 5; // limit concurrent downloads

const DOWNLOAD_DIR = "./downloads";
const IMAGE_DIR = path.join(DOWNLOAD_DIR, "images");
const VIDEO_DIR = path.join(DOWNLOAD_DIR, "videos");
const LOG_DIR = "./logs";
const CSV_DIR = `./csv/${DateTime.utc().toFormat("yyyy-LL-dd")}`;
const MISSING_MEDIA_FILE = path.join(LOG_DIR, `missing_media.json`);
const PROGRESS_FILE = "./cj_import_progress.json";

[DOWNLOAD_DIR, IMAGE_DIR, VIDEO_DIR, LOG_DIR, CSV_DIR].forEach(f => {
  if (!fs.existsSync(f)) fs.mkdirSync(f, { recursive: true });
});

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ---------- Helper: Download file (with parallel support) ----------
async function downloadFile(url, folder, retries = 3) {
  if (!url) return null;
  const filename = path.basename(url.split("?")[0]);
  const filepath = path.join(folder, filename);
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
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 2000));
      return downloadFile(url, folder, retries - 1);
    }
    console.error(`❌ Failed to download ${url}: ${err.message}`);
    return null;
  }
}

// ---------- Fetch CJ products ----------
async function fetchCJPage(pageNum, retries = 3) {
  try {
    const res = await axios.get("https://developers.cjdropshipping.com/api2.0/v1/product/list", {
      headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
      params: { pageNum, pageSize: PAGE_SIZE }
    });
    return res?.data?.data?.list || [];
  } catch (err) {
    if (retries > 0) {
      console.log(`⚠️ Retry fetching page ${pageNum}...`);
      await new Promise(r => setTimeout(r, 2000));
      return fetchCJPage(pageNum, retries - 1);
    }
    console.error(`❌ Failed fetching page ${pageNum}: ${err.message}`);
    return [];
  }
}

// ---------- Load missing media ----------
let missingMedia = [];
if (fs.existsSync(MISSING_MEDIA_FILE)) {
  missingMedia = JSON.parse(fs.readFileSync(MISSING_MEDIA_FILE, "utf-8"));
}

// ---------- Process a batch of products ----------
async function processProductsBatch(products) {
  const bulkOps = [];

  for (const p of products) {
    try {
      const basePrice = parseFloat((p.sellPrice || 0).toString().split("--")[0].trim());
      const sellingPrice = (basePrice * 1.3).toFixed(2);

      const supplierInfo = {
        name: "CJdropshipping",
        supplierProductId: p.pid,
        supplierPrice: basePrice,
        stock: p.sellableStock || 100,
        shippingTimeDays: p.shippingTime || 7
      };

      // ---------- Parallel download of images ----------
      const imageUrls = Array.isArray(p.productImages) ? p.productImages : p.productImage ? [p.productImage] : [];
      const imageChunks = [];
      for (let i = 0; i < imageUrls.length; i += MAX_PARALLEL_DOWNLOADS) {
        imageChunks.push(imageUrls.slice(i, i + MAX_PARALLEL_DOWNLOADS));
      }
      const images = [];
      for (const chunk of imageChunks) {
        const results = await Promise.allSettled(chunk.map(url => downloadFile(url, IMAGE_DIR)));
        results.forEach(r => { if (r.status === "fulfilled" && r.value) images.push(r.value); });
      }

      // ---------- Main image auto-fill ----------
      const mainImage = images.length > 0 ? images[0] : null;

      // ---------- Parallel download of video ----------
      const video = p.videoUrl ? await downloadFile(p.videoUrl, VIDEO_DIR) : null;

      // ---------- Log missing media ----------
      const missingEntryIndex = missingMedia.findIndex(m => m.pid === p.pid);
      if (!mainImage || images.length === 0 || !video) {
        const entry = {
          pid: p.pid,
          name: p.productNameEn,
          missingMainImage: !mainImage,
          missingImages: images.length === 0,
          missingVideo: !video
        };
        if (missingEntryIndex > -1) missingMedia[missingEntryIndex] = entry;
        else missingMedia.push(entry);
      } else if (missingEntryIndex > -1) {
        missingMedia.splice(missingEntryIndex, 1); // resolved media
      }
      fs.writeFileSync(MISSING_MEDIA_FILE, JSON.stringify(missingMedia, null, 2));

      // ---------- MongoDB bulk operation ----------
      bulkOps.push({
        updateOne: {
          filter: { name: p.productNameEn },
          update: {
            $set: {
              name: p.productNameEn,
              price: sellingPrice,
              mainImage,
              images,
              video,
              lastCheckedUTC: DateTime.utc().toISO()
            },
            $push: { suppliers: supplierInfo },
            $max: { stock: supplierInfo.stock }
          },
          upsert: true
        }
      });

      if (bulkOps.length >= BULK_SIZE) {
        await Product.bulkWrite(bulkOps);
        bulkOps.length = 0;
      }
    } catch (err) {
      console.error(`❌ Error processing product ${p.productNameEn}: ${err.message}`);
    }
  }

  if (bulkOps.length > 0) {
    await Product.bulkWrite(bulkOps);
  }
}

// ---------- CSV Export ----------
async function exportProductsToCSV() {
  const allProducts = await Product.find({});
  const parser = new Parser();
  const csv = parser.parse(allProducts.map(p => ({
    Name: p.name,
    Price: p.price,
    Stock: p.stock,
    Suppliers: Array.isArray(p.suppliers)
      ? p.suppliers.map(s => `${s.name}(${s.supplierProductId}):${s.supplierPrice}`).join("; ")
      : "",
    MainImage: p.mainImage,
    Images: Array.isArray(p.images) ? p.images.join("; ") : "",
    Video: p.video,
    LastCheckedUTC: p.lastCheckedUTC
  })));
  const filename = path.join(CSV_DIR, `imported_products.csv`);
  fs.writeFileSync(filename, csv);
  console.log(`📦 CSV exported to ${filename}`);
}

// ---------- Main Import Function ----------
async function importAllCJProducts() {
  let lastPage = 0;
  if (fs.existsSync(PROGRESS_FILE)) {
    const progressData = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf-8"));
    lastPage = progressData.lastPage || 0;
  }

  const firstPage = await fetchCJPage(1);
  const totalProductsCount = firstPage.length > 0 ? firstPage[0].total || firstPage.length : firstPage.length;
  const totalPages = Math.ceil(totalProductsCount / PAGE_SIZE);
  console.log(`Total products: ${totalProductsCount}, total pages: ${totalPages}`);
  console.log(`Resuming from page: ${lastPage + 1}`);

  const progressBar = new cliProgress.SingleBar({
    format: 'Importing [{bar}] {percentage}% | Page {value}/{total} | Missing Media: {missing}',
    hideCursor: true,
  }, cliProgress.Presets.shades_classic);
  progressBar.start(totalPages, lastPage, { missing: missingMedia.length });

  for (let currentPage = lastPage + 1; currentPage <= totalPages; currentPage++) {
    const products = await fetchCJPage(currentPage);
    await processProductsBatch(products);

    fs.writeFileSync(PROGRESS_FILE, JSON.stringify({ lastPage: currentPage }, null, 2));
    progressBar.update(currentPage, { missing: missingMedia.length });
  }

  // Retry missing media
  if (missingMedia.length > 0) {
    console.log(`\n🔄 Retrying missing media for ${missingMedia.length} products...`);
    const retryProducts = [];
    for (const m of missingMedia) {
      const p = await Product.findOne({ name: m.name });
      if (p) retryProducts.push({
        ...p.toObject(),
        productImage: p.mainImage,
        productImages: p.images,
        videoUrl: p.video
      });
    }
    await processProductsBatch(retryProducts);
  }

  progressBar.stop();
  console.log("\n🎉 CJ products import/update completed!");

  await exportProductsToCSV();
  console.log("\n✅ All products exported to CSV");
  console.log(`\n📄 Missing media report saved: ${MISSING_MEDIA_FILE}`);

  await mongoose.disconnect();
}

importAllCJProducts();