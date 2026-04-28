// services/supplierSync.js

import Product from "../models/Product.js";
import axios from "axios";

const CJ_API_KEY = process.env.CJ_API_KEY;

const sleep = (ms) => new Promise(res => setTimeout(res, ms));

async function fetchProductDetails(productId) {
  try {
    const res = await axios.get(
      `https://api.cjdropshipping.com/api/product/getProductDetail`,
      {
        params: {
          productId,
          api_key: CJ_API_KEY, // ✅ correct key
        },
        timeout: 10000,
      }
    );

    return res.data;
  } catch (err) {
    console.log(`❌ Fetch error for ${productId}:`, err.message);
    return null;
  }
}

// 🔥 MAIN SYNC FUNCTION
export async function runSupplierSync(productIds = []) {
  console.log("🕒 Running supplier sync...");

  for (const id of productIds) {
    const data = await fetchProductDetails(id);

    if (!data || !data.result) {
      console.log(`⚠️ Skipped product ${id}`);
      continue;
    }

    const product = data.data;

    try {
      await Product.updateOne(
        { supplierProductId: id }, // or match your schema
        {
          $set: {
            price: product.sellPrice || 0,
            stock: product.stock || 0,
            updatedAt: new Date(),
          },
        }
      );

      console.log(`✅ Updated product ${id}`);

      // 🔥 throttle
      await sleep(300);

    } catch (err) {
      console.log(`❌ DB error for ${id}`);
    }
  }

  console.log("✅ Supplier sync complete!");
}