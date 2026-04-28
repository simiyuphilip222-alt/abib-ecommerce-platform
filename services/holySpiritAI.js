import Order from "../models/Order.js"
import Product from "../models/Product.js"

async function holySpirit() {
  const orders = await Order.find()
  const products = await Product.find()

  const revenue = orders.reduce((sum, o) => sum + o.total, 0)
  const lowStock = products.filter(p => p.stock < 5)

  return { revenue, orders: orders.length, lowStock }
}

export default holySpirit