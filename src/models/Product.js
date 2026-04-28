import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    externalId: { type: String, unique: true, index: true },

    name: String,
    category: String,

    description: String,

    price: Number,
    comparePrice: Number,
    currency: String,

    images: [String],
    thumbnail: String,

    video: String,

    stock: Number,

    shipping: {
      fee: Number,
      from: String,
      to: String,
    },

    rating: Number,
    totalReviews: Number,
    soldcount: Number,

    variants: Array,

    tags: [String],

    overview: String,

    productInfo: Object,

    source: Object,
  },
  { timestamps: true }
);

export const Product = mongoose.model("Product", productSchema);