import Product from "../models/product.js";

// Free keyword search for products
export const getSemanticSearchResults = async (query) => {
  try {
    const products = await Product.find();

    if (!query) return products;

    const lowerQuery = query.toLowerCase();

    const filtered = products.filter(p =>
      (p.name && p.name.toLowerCase().includes(lowerQuery)) ||
      (p.description && p.description.toLowerCase().includes(lowerQuery))
    );

    return filtered;

  } catch (error) {
    console.error("Search Error:", error);
    return await Product.find(); // fallback: return all products
  }
};