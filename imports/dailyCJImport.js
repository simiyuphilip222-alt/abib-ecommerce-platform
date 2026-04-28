// imports/dailyCJImport.js
import fs from "fs";
import path from "path";
import axios from "axios";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cliProgress from "cli-progress";
import { Parser } from "json2csv";
import { DateTime } from "luxon";
import Product from "../models/Product.js";

dotenv.config();

// ---------- Config ----------
const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;
const PAGE_SIZE = 100;
const CONCURRENT_PAGES = 5;
const BULK_SIZE = 500;
const CSV_CHUNK_SIZE = 50000;
const DOWNLOAD_DIR = "./downloads";
const DAYS_TO_KEEP = 30;

// ---------- UTC Folders ----------
const TODAY = DateTime.utc().toFormat("yyyy-LL-dd");
const LOG_DIR = "./logs";
const CSV_DIR = `./csv/${TODAY}`;
[LOG_DIR, CSV_DIR, DOWNLOAD_DIR].forEach(f => fs.existsSync(f) || fs.mkdirSync(f, { recursive: true }));
["images", "videos"].forEach(f => { const folder = path.join(DOWNLOAD_DIR, f); fs.existsSync(folder) || fs.mkdirSync(folder, { recursive: true }); });

const LOG_FILE = path.join(LOG_DIR, `${TODAY}_import_log.txt`);
const UPDATE_LOG_FILE = path.join(LOG_DIR, `${TODAY}_daily_update_log.json`);
const PROGRESS_FILE = "./cj_import_progress.json";
const FAILED_FILE = "./failed_products.json";
const MISSING_MEDIA_FILE = "./missing_media.json";

// ---------- Redirect console ----------
const logStream = fs.createWriteStream(LOG_FILE, { flags: "a" });
console.log = (...args) => logStream.write(args.join(" ") + "\n");
console.error = (...args) => logStream.write(args.join(" ") + "\n");

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ---------- Load previous progress ----------
let lastImportedPage = 0;
if (fs.existsSync(PROGRESS_FILE)) lastImportedPage = JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf-8")).lastPage || 0;
let failedProducts = fs.existsSync(FAILED_FILE) ? JSON.parse(fs.readFileSync(FAILED_FILE, "utf-8")) : [];
let missingMedia = fs.existsSync(MISSING_MEDIA_FILE) ? JSON.parse(fs.readFileSync(MISSING_MEDIA_FILE, "utf-8")) : [];
let dailyUpdateLog = fs.existsSync(UPDATE_LOG_FILE) ? JSON.parse(fs.readFileSync(UPDATE_LOG_FILE, "utf-8")) : [];

let importedCount = 0;
let totalProductsCount = 0;

// ---------- Progress Bar ----------
const progressBar = new cliProgress.SingleBar({
  format: 'Importing [{bar}] {percentage}% | Imported: {value}/{total} | Failed: {failed} | ETA: {eta_formatted}',
  hideCursor: true,
}, cliProgress.Presets.shades_classic);

// ---------- Helper Functions ----------
async function fetchCJPage(pageNum, retries = 3) {
  try {
    const res = await axios.get("https://developers.cjdropshipping.com/api2.0/v1/product/list", {
      headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
      params: { pageNum, pageSize: PAGE_SIZE }
    });
    return res?.data?.data?.list || [];
  } catch (err) {
    if (retries > 0) { await new Promise(r => setTimeout(r, 2000)); return fetchCJPage(pageNum, retries - 1); }
    failedProducts.push({ page: pageNum, error: err.message });
    fs.writeFileSync(FAILED_FILE, JSON.stringify(failedProducts, null, 2));
    return [];
  }
}

async function downloadFile(url, folder) {
  if (!url) return null;
  const filename = path.basename(url.split("?")[0]);
  const filepath = path.join(DOWNLOAD_DIR, folder, filename);
  if (fs.existsSync(filepath)) return filepath;
  try {
    const response = await axios.get(url, { responseType: "stream" });
    const writer = fs.createWriteStream(filepath);
    response.data.pipe(writer);
    await new Promise((resolve, reject) => { writer.on("finish", resolve); writer.on("error", reject); });
    return filepath;
  } catch { return null; }
}

async function processProductsBatch(products) {
  const bulkOps = [];
  for (const p of products) {
    try {
      let basePrice = parseFloat((p.sellPrice || 0).toString().split("--")[0].trim());
      const sellingPrice = (basePrice * 1.3).toFixed(2);
      const supplierInfo = { name: "CJdropshipping", supplierProductId: p.pid, supplierPrice: basePrice, stock: p.sellableStock || 100, shippingTimeDays: p.shippingTime || 7 };

      const mainImageLocal = await downloadFile(p.productImage, "images");
      const allImagesLocal = Array.isArray(p.productImages) ? await Promise.all(p.productImages.map(url => downloadFile(url, "images"))) : [];
      const filteredImages = allImagesLocal.filter(Boolean);
      const videoLocal = p.videoUrl ? await downloadFile(p.videoUrl, "videos") : null;

      if (!mainImageLocal || filteredImages.length === 0 || !videoLocal) {
        missingMedia.push({ pid: p.pid, name: p.productNameEn, missingMainImage: !mainImageLocal, missingImages: filteredImages.length === 0, missingVideo: !videoLocal });
        fs.writeFileSync(MISSING_MEDIA_FILE, JSON.stringify(missingMedia, null, 2));
      }

      dailyUpdateLog.push({ pid: p.pid, name: p.productNameEn, updatedAtUTC: DateTime.utc().toISO(), price: sellingPrice, stock: supplierInfo.stock });
      fs.writeFileSync(UPDATE_LOG_FILE, JSON.stringify(dailyUpdateLog, null, 2));

      bulkOps.push({ updateOne: { filter: { name: p.productNameEn }, update: { $set: { name: p.productNameEn, price: sellingPrice, mainImage: mainImageLocal, images: filteredImages, video: videoLocal, lastCheckedUTC: DateTime.utc().toISO() }, $push: { suppliers: supplierInfo }, $max: { stock: supplierInfo.stock } }, upsert: true } });

      if (bulkOps.length >= BULK_SIZE) { await Product.bulkWrite(bulkOps); importedCount += bulkOps.length; bulkOps.length = 0; progressBar.update(importedCount, { failed: failedProducts.length }); }
    } catch (err) { failedProducts.push({ pid: p.pid, name: p.productNameEn, error: err.message }); fs.writeFileSync(FAILED_FILE, JSON.stringify(failedProducts, null, 2)); }
  }

  if (bulkOps.length > 0) { await Product.bulkWrite(bulkOps); importedCount += bulkOps.length; progressBar.update(importedCount, { failed: failedProducts.length }); }
}

async function processBatch(startPage, totalPages) {
  const pages = [];
  for (let i = 0; i < CONCURRENT_PAGES; i++) { const page = startPage + i; if (page <= totalPages) pages.push(page); }
  const results = await Promise.all(pages.map(p => fetchCJPage(p)));
  for (const products of results) await processProductsBatch(products);
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify({ lastPage: startPage + pages.length - 1 }));
}

async function exportProductsToCSV() {
  const allProducts = await Product.find({});
  const chunks = [];
  for (let i = 0; i < allProducts.length; i += CSV_CHUNK_SIZE) chunks.push(allProducts.slice(i, i + CSV_CHUNK_SIZE));
  let part = 1;
  for (const chunk of chunks) {
    const productsForCSV = chunk.map(p => ({ Name: p.name ?? "", Price: p.price ?? "", Stock: p.stock ?? "", Suppliers: Array.isArray(p.suppliers) ? p.suppliers.map(s => `${s.name}(${s.supplierProductId}):${s.supplierPrice}`).join("; ") : "", MainImage: p.mainImage ?? "", Images: Array.isArray(p.images) ? p.images.join("; ") : "", Video: p.video ?? "", LastCheckedUTC: p.lastCheckedUTC ?? "" }));
    const parser = new Parser();
    const csv = parser.parse(productsForCSV);
    const filename = path.join(CSV_DIR, `imported_products_part${part}.csv`);
    fs.writeFileSync(filename, csv);
    console.log(`📦 CSV exported to ${filename}`);
    part++;
  }
}

// ---------- Cleanup Old Files ----------
function cleanupOldFiles(dir) {
  if (!fs.existsSync(dir)) return;
  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const fullPath = path.join(dir, file);
    const stats = fs.statSync(fullPath);
    const ageDays = DateTime.utc().diff(DateTime.fromJSDate(stats.mtime), "days").days;
    if (ageDays > DAYS_TO_KEEP) fs.rmSync(fullPath, { recursive: true, force: true });
  });
}

// ---------- Main Import ----------
async function importAllCJProducts() {
  const firstPage = await fetchCJPage(1);
  totalProductsCount = firstPage.length > 0 ? firstPage[0].total || firstPage.length : firstPage.length;
  const totalPages = Math.ceil(totalProductsCount / PAGE_SIZE);
  console.log(`Total products: ${totalProductsCount}, total pages: ${totalPages}`);

  progressBar.start(totalProductsCount, importedCount, { failed: failedProducts.length });
  for (let currentPage = lastImportedPage + 1; currentPage <= totalPages; currentPage += CONCURRENT_PAGES) await processBatch(currentPage, totalPages);
  progressBar.stop();
  if (fs.existsSync(PROGRESS_FILE)) fs.unlinkSync(PROGRESS_FILE);

  console.log("\n📊 Daily import completed");
  console.log(`✅ Total imported/updated: ${importedCount}`);
  console.log(`❌ Total failed: ${failedProducts.length}`);

  await exportProductsToCSV();

  // Cleanup old files
  cleanupOldFiles("./csv");
  cleanupOldFiles("./logs");
  console.log(`🗑️ Cleanup complete: removed files older than ${DAYS_TO_KEEP} days`);

  process.exit();
}

importAllCJProducts();