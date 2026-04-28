// app.js
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

// Routes
import searchRoutes from "./routes/searchRoutes.js";
import tagRoutes from "./routes/tagRoutes.js";
import marketplaceRoutes from "./routes/marketplaceRoutes.js";

// Services
import { buildVectorDB } from "./services/aiSearchService.js";

// Optional: scheduled jobs
import "./jobs/marketplaceSyncJob.js";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/abib", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log("MongoDB connected");
    buildVectorDB()
      .then(() => console.log("Vector DB initialized"))
      .catch((err) => console.error("Vector DB build error:", err));
  })
  .catch((err) => console.error("MongoDB connection error:", err));

// Routes
app.use("/api/search", searchRoutes);
app.use("/api/tag", tagRoutes);
app.use("/api/marketplace", marketplaceRoutes);

// Health check
app.get("/", (req, res) => res.send("ABIB Backend Running"));

export default app;