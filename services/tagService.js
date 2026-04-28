import Product from "../models/product.js";

// Simple AI-generated tag simulation
export async function generateTags(productId) {
  const product = await Product.findById(productId);
  if (!product) throw new Error("Product not found");

  // Example tags
  product.tags = product.title.split(" ").map((w) => w.toLowerCase());
  await product.save();
  return product.tags;
}