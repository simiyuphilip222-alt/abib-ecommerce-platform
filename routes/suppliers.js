import express from "express"
import Product from "../models/Product.js"
import chooseSupplier from "../services/supplierRouter.js"

const router = express.Router()

// Example: get supplier recommendation for a product
router.get("/:productId", async (req, res) => {
  try {
    const product = await Product.findById(req.params.productId)
    if (!product) return res.status(404).json({ error: "Product not found" })

    const supplier = chooseSupplier(product)
    res.json(supplier)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router