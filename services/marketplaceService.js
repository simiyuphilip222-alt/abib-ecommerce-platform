import Product from "../models/product.js";

export async function syncToMarketplace() {
  const products = await Product.find();
  console.log("Syncing", products.length, "products to marketplaces...");
  return true;
}