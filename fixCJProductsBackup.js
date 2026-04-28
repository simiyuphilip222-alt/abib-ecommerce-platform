import mongoose from "mongoose";
import Product from "./models/Product.js";
import dotenv from "dotenv";

dotenv.config();

async function fixCJProducts() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ MongoDB connected");

  // Add missing source field
  const sourceResult = await Product.updateMany(
    { source: { $exists: false } },
    { $set: { source: "CJ" } }
  );
  console.log(`✅ Fixed 'source' for ${sourceResult.modifiedCount} products`);

  // Add empty images array if missing
  const imagesResult = await Product.updateMany(
    { images: { $exists: false } },
    { $set: { images: [] } }
  );
  console.log(`✅ Added empty 'images' for ${imagesResult.modifiedCount} products`);

  // Add empty videos array if missing
  const videosResult = await Product.updateMany(
    { videos: { $exists: false } },
    { $set: { videos: [] } }
  );
  console.log(`✅ Added empty 'videos' for ${videosResult.modifiedCount} products`);

  // Show sample fixed products
  const sample = await Product.find({ source: "CJ" }).limit(5);
  console.log("Sample updated products:", sample);

  await mongoose.disconnect();
  console.log("✅ MongoDB disconnected");
}

fixCJProducts();