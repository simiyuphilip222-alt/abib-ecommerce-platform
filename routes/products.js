import express from "express";
import Product from "../models/Product.js";

const router = express.Router();

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeCatalogValue = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const ensureAbsoluteMediaUrl = (req, file, type) => {
  if (!file) return null;
  if (/^https?:\/\//i.test(file)) return file;

  const normalizedFile = String(file).replace(/^\/+/, "");
  return `${req.protocol}://${req.get("host")}/media/${type}/${normalizedFile}`;
};

const normalizePagination = (pageInput, limitInput) => {
  const page = Math.max(1, Number.parseInt(pageInput, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(limitInput, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const buildCategoryMatcher = (category) => {
  const normalized = normalizeCatalogValue(category);

  if (!normalized) {
    return null;
  }

  const tokens = normalized.split(" ").filter(Boolean);

  if (tokens.length === 0) {
    return null;
  }

  return new RegExp(tokens.map(escapeRegex).join("[^a-z0-9]*"), "i");
};

const buildProductQuery = ({ q, search, category, minPrice, maxPrice }) => {
  const query = {};
  const searchValue = String(search || q || "").trim();

  if (searchValue) {
    query.$or = [
      { name: { $regex: searchValue, $options: "i" } },
      { description: { $regex: searchValue, $options: "i" } },
      { shortDescription: { $regex: searchValue, $options: "i" } },
      { longDescription: { $regex: searchValue, $options: "i" } },
      { brand: { $regex: searchValue, $options: "i" } },
      { tags: { $elemMatch: { $regex: searchValue, $options: "i" } } },
    ];
  }

  if (category) {
    const categoryMatcher = buildCategoryMatcher(category);

    if (categoryMatcher) {
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { category: { $regex: categoryMatcher } },
            { tags: { $elemMatch: { $regex: categoryMatcher } } },
          ],
        },
      ];
    }
  }

  if (minPrice || maxPrice) {
    query.price = {};

    if (minPrice) {
      query.price.$gte = Number(minPrice);
    }

    if (maxPrice) {
      query.price.$lte = Number(maxPrice);
    }
  }

  return query;
};

const normalizeProduct = (req, product) => ({
  ...product,
  thumbnail: ensureAbsoluteMediaUrl(req, product.thumbnail, "images"),
  mainImage: ensureAbsoluteMediaUrl(req, product.mainImage, "images"),
  images: (product.images || []).map((image) =>
    ensureAbsoluteMediaUrl(req, image, "images")
  ),
  video: ensureAbsoluteMediaUrl(req, product.video, "videos"),
  variants: (product.variants || []).map((variant) => ({
    ...variant,
    image: ensureAbsoluteMediaUrl(req, variant.image, "images"),
  })),
});

router.get("/", async (req, res) => {
  try {
    const { page, limit, skip } = normalizePagination(
      req.query.page,
      req.query.limit
    );
    const query = buildProductQuery(req.query);
    const sort =
      req.query.sort === "price_asc"
        ? { price: 1 }
        : req.query.sort === "price_desc"
          ? { price: -1 }
          : req.query.sort === "name_asc"
            ? { name: 1 }
            : { createdAt: -1 };

    const total = await Product.countDocuments(query);
    const totalPages = Math.ceil(total / limit);

    const products = await Product.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean();

    res.json({
      success: true,
      data: products.map((product) => normalizeProduct(req, product)),
      filters: {
        q: req.query.q || req.query.search || "",
        category: req.query.category || "",
        minPrice: req.query.minPrice || "",
        maxPrice: req.query.maxPrice || "",
        sort: req.query.sort || "latest",
      },
      pagination: { total, page, limit, totalPages },
    });
  } catch (error) {
    console.error("Error fetching products:", error.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).lean();

    if (!product) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }

    return res.json({ success: true, data: normalizeProduct(req, product) });
  } catch (error) {
    console.error("Error fetching product:", error.message);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

export default router;
