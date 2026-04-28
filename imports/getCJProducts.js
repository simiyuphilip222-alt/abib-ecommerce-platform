import Product from "../models/Product.js";
import { cjRequest } from "./cjApi.js";

async function getCJProducts(page = 1, pageSize = 50) {
  try {
    const cjProducts = await cjRequest("/product/getProductList", { page, pageSize });

    if (!cjProducts?.result || !cjProducts.result.length) {
      console.log("⚠️ No CJ products returned.");
      return [];
    }

    const importedProducts = [];

    for (const p of cjProducts.result) {
      const newProduct = {
        name: p.productName,
        price: p.sellPrice,
        stock: p.stock || 0,
        images: p.imageUrls || [],
        videos: p.videoUrls || [],
        shortDescription: p.shortDescription || "",
        longDescription: p.longDescription || "",
        suppliers: [
          {
            name: "CJ Dropshipping",
            supplierProductId: p.productId,
            supplierPrice: p.sellPrice,
            stock: p.stock,
            shippingTimeDays: 7,
          },
        ],
      };

      const saved = await Product.updateOne(
        { name: newProduct.name },
        { $set: newProduct },
        { upsert: true }
      );

      importedProducts.push(newProduct);
    }

    console.log(`✅ Imported/Updated ${importedProducts.length} CJ products with images & videos.`);
    return importedProducts;
  } catch (err) {
    console.error("❌ Failed to fetch or import CJ products:", err.message || err);
    return [];
  }
}

export default getCJProducts;