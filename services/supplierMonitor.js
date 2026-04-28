// services/supplierMonitor.js

import Product from "../models/Product.js";
import fetch from "node-fetch";

const CJ_API_KEY = process.env.CJ_API_KEY;

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

// ---------------- SAFE FETCH ----------------
async function safeFetch(url, options = {}) {
  try {
    const res = await fetch(url, { ...options, timeout: 10000 });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const contentType = res.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
      return await res.json();
    }

    console.warn(`⚠️ Non-JSON response from ${url}`);
    return null;

  } catch (err) {
    console.error(`Fetch error: ${err.message}`);
    return null;
  }
}

// ---------------- CJ FETCH ----------------
async function fetchCJ(product) {
  // ✅ ONLY process CJ products
  if (product.source !== "CJ") return null;

  // ❗ IMPORTANT: you must store CJ productId in DB
  const cjId = product.supplierProductId || product.cjProductId;

  if (!cjId) {
    console.warn(`⚠️ Missing CJ product ID for ${product.name}`);
    return null;
  }

  return safeFetch(
    `https://api.cjdropshipping.com/api/product/getProductDetail?productId=${cjId}&api_key=${CJ_API_KEY}`
  );
}

// ---------------- MAIN SYNC ----------------
export const updateSupplierData = async () => {
  console.log("🕒 Running supplier sync...");

  const BATCH_SIZE = 20;
  let skip = 0;

  while (true) {
    const products = await Product.find({ source: "CJ" })
      .skip(skip)
      .limit(BATCH_SIZE);

    if (!products.length) break;

    for (const product of products) {
      try {
        const data = await fetchCJ(product);

        if (!data || !data.result) {
          console.warn(`⚠️ No data for ${product.name}`);
          continue;
        }

        const cj = data.data;

        // ✅ Extract relevant fields safely
        const updatedPrice = parseFloat(cj.sellPrice || 0);
        const updatedStock = parseInt(cj.stock || 0);

        // ✅ Update product
        product.price = Math.max(updatedPrice * 1.2, product.price);
        product.stock = updatedStock;
        product.updatedAt = new Date();

        await product.save();

        console.log(`✅ Updated: ${product.name}`);

        // 🔥 CRITICAL: throttle requests
        await sleep(300);

      } catch (err) {
        console.error(`❌ Error updating ${product.name}: ${err.message}`);
      }
    }

    skip += BATCH_SIZE;
  }

  console.log("✅ Supplier sync complete!");
};