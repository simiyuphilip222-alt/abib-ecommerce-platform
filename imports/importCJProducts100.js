// imports/importCJProducts100.js
import mongoose from "mongoose";
import dotenv from "dotenv";
import axios from "axios";
import Product from "../models/Product.js"; // your Mongoose product model

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;
const PAGE_SIZE = 50; // 50 products per page
const TOTAL_PRODUCTS = 100; // total we want to import

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.error("❌ MongoDB connection failed:", err);
    process.exit(1);
  }
}

async function fetchCJProducts(page = 1) {
  try {
    const url = `https://api.cjdropshipping.com/api2.0/v1/products?access_token=${CJ_ACCESS_TOKEN}&page=${page}&limit=${PAGE_SIZE}`;
    const res = await axios.get(url);

    // ✅ Fix: CJ products are usually under data.list
    const products = res.data?.data?.list || [];
    return products;
  } catch (err) {
    console.error("❌ Error fetching CJ products:", err.message);
    return [];
  }
}

async function importProducts() {
  let importedCount = 0;
  const totalPages = Math.ceil(TOTAL_PRODUCTS / PAGE_SIZE);

  for (let page = 1; page <= totalPages; page++) {
    console.log(`➡️ Importing page ${page}/${totalPages}`);
    const products = await fetchCJProducts(page);

    for (const p of products) {
      // Skip products missing required fields
      if (!p.productName || !p.salePrice) continue;

      const newProduct = new Product({
        name: p.productName,
        price: parseFloat(p.salePrice),
        description: p.productDescription || "",
        images: p.images || [],
        // add other fields if your schema has them
      });

      try {
        await newProduct.save();
        importedCount++;
      } catch (err) {
        console.error("MongoDB import error:", err.message);
      }
    }
  }

  console.log(`🎉 Finished importing ${importedCount} products`);
}

async function run() {
  await connectDB();
  await importProducts();
  mongoose.connection.close();
}

run();