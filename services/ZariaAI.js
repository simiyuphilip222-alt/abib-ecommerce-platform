import Product from "../models/Product.js"

async function zaria(message) {
  if (message.includes("cheap")) {
    const products = await Product.find({ price: { $lt: 50 } })
    return { reply: "Here are affordable products", products }
  }
  return { reply: "I can help you find products" }
}

export default zaria