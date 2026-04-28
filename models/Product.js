import mongoose from "mongoose";

/* ---------------- VARIANTS ---------------- */
const variantSchema = new mongoose.Schema({
  color: { type: String, default: "Default" },
  size: { type: String, default: "One Size" },
  sku: { type: String, default: null },

  stock: { type: Number, default: 0 },
  price: { type: Number, default: 0 },
  image: { type: String, default: null },
});

/* ---------------- REVIEWS ---------------- */
const reviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  rating: { type: Number, min: 1, max: 5 },
  comment: String,
  createdAt: { type: Date, default: Date.now },
});

/* ---------------- SOURCE ---------------- */
const sourceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  type: { type: String, required: true },
  productId: { type: String, index: true },
  productUrl: { type: String, default: null },
});

/* ---------------- MAIN PRODUCT ---------------- */
const productSchema = new mongoose.Schema(
  {
    /* BASIC INFO */
    name: { type: String, required: true, index: true },
    shortDescription: String,
    longDescription: String,

    /* PRICING */
    price: { type: Number, required: true, default: 0, index: true },
    comparePrice: { type: Number, default: 0 },
    currency: { type: String, default: "USD" },
    discount: { type: Number, default: 0 },

    /* MEDIA (CAROUSEL SUPPORT) */
    images: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length <= 10; // allow up to 10 images safely
        },
        message: "Maximum 10 images allowed",
      },
    },

    thumbnail: { type: String, default: null },
    video: { type: String, default: null },

    /* CLASSIFICATION */
    category: { type: String, default: "others", index: true },
    brand: { type: String, default: "Generic", index: true },
    tags: { type: [String], default: [], index: true },

    /* INVENTORY */
    stock: { type: Number, default: 0 },
    lowStockThreshold: { type: Number, default: 5 },

    variants: { type: [variantSchema], default: [] },

    /* SHIPPING */
    shippingCost: { type: Number, default: 0 },
    deliveryTime: { type: String, default: "10-20 days" },
    freeShipping: { type: Boolean, default: false },

    /* SOURCE */
    source: sourceSchema,

    /* ENGAGEMENT */
    rating: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },

    reviews: { type: [reviewSchema], default: [] },

    /* VISIBILITY FLAGS */
    isFeatured: { type: Boolean, default: false },
    isNew: { type: Boolean, default: false },
    isBestSeller: { type: Boolean, default: false },
    isTrending: { type: Boolean, default: false },

    /* VENDOR */
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      default: null,
    },

    /* SOCIAL */
    likedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    suppressReservedKeysWarning: true,
  }
);

/* ---------------- INDEXES ---------------- */
productSchema.index({
  name: "text",
  shortDescription: "text",
  longDescription: "text",
  tags: "text",
  brand: "text",
  category: "text",
});

productSchema.index({
  price: 1,
  rating: -1,
  soldCount: -1,
  viewCount: -1,
});

/* ---------------- EXPORT ---------------- */
const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);

export default Product;