// server.js
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { searchProducts } from "./services/aiSearchService.js";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 5000;

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("MongoDB connected"))
.catch((err) => console.error("MongoDB connection error:", err));

// Test route for AI search
app.get("/search", async (req, res) => {
  const { q } = req.query;
  try {
    const results = await searchProducts(q);
    res.json(results);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});