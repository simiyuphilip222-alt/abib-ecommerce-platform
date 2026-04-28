import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, default: 0 },
  comparePrice: { type: Number, default: 0 },
  description: { type: String, default: "" },
  shortDescription: { type: String, default: "" },
  stock: { type: Number, default: 0 },
  mainImage: { type: String, default: null },
  images: { type: [String], default: [] },
  videos: { type: [String], default: [] },
  category: { type: String, default: "accessories" },
  tags: { type: [String], default: [] },
  brand: { type: String, default: "Generic" },
  source: { type: String },
  rating: { type: Number, default: 4.5 },
  numReviews: { type: Number, default: 0 },
  lastCheckedUTC: { type: Date, default: Date.now },
}, { timestamps: true, strict: false }); // <-- allows extra fields

export default mongoose.model("Product", productSchema);