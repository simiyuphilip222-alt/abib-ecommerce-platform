// exports/exportProductsToCSV.js

import { Parser } from "json2csv";

/**
 * Safely exports products to CSV.
 * Handles missing fields and empty images arrays.
 * @param {Array} products - Array of product objects from CJ.
 * @returns {string|null} CSV string or null if error.
 */
export function exportProductsToCSV(products) {
  try {
    const csvFields = [
      "ID",
      "Name",
      "SKU",
      "Price",
      "Stock",
      "Images",
      "Description",
      "Category",
    ];

    const csvData = products.map((p) => ({
      ID: p.id ?? "",
      Name: p.name ?? "",
      SKU: p.sku ?? "",
      Price: p.price ?? "",
      Stock: p.stock ?? "",
      Images: Array.isArray(p.images) ? p.images.join("; ") : "",
      Description: p.description ?? "",
      Category: p.category ?? "",
    }));

    const json2csvParser = new Parser({ fields: csvFields });
    const csv = json2csvParser.parse(csvData);
    return csv;
  } catch (err) {
    console.error("Error exporting products to CSV:", err);
    return null;
  }
}