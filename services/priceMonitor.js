import Product from "../models/Product.js";

export const checkProducts = async () => {

  const products = await Product.find();

  let alerts = [];

  products.forEach((product) => {

    if (product.stock === 0) {
      alerts.push({
        type: "OUT_OF_STOCK",
        message: `${product.name} is out of stock`
      });
    }

    if (product.stock > 0 && product.stock < 5) {
      alerts.push({
        type: "LOW_STOCK",
        message: `${product.name} stock is running low`
      });
    }

    if (product.price < product.supplierPrice) {
      alerts.push({
        type: "LOSS_WARNING",
        message: `${product.name} price is below supplier cost`
      });
    }

  });

  return alerts;
};