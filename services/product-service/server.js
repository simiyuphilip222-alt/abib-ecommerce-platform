import express from "express";
import mongoose from "mongoose";
import Product from "./models/Product.js";

const app = express();
app.use(express.json());

mongoose.connect(process.env.MONGO_URL);

/* CREATE PRODUCT */
app.post("/", async (req, res) => {
  const product = await Product.create(req.body);
  res.json(product);
});

/* GET PRODUCTS */
app.get("/", async (req, res) => {
  const products = await Product.find();
  res.json(products);
});

app.listen(5000, () => console.log("Product service running"));