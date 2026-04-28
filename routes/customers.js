import express from "express"
import mongoose from "mongoose"

const router = express.Router()

// Simple Customer model (in real project move to models/Customer.js)
const customerSchema = new mongoose.Schema({
  name: String,
  email: String,
  password: String,
  createdAt: { type: Date, default: Date.now }
})

const Customer = mongoose.model("Customer", customerSchema)

// Get all customers
router.get("/", async (req, res) => {
  const customers = await Customer.find()
  res.json(customers)
})

// Add a new customer
router.post("/", async (req, res) => {
  const customer = new Customer(req.body)
  await customer.save()
  res.json(customer)
})

export default router