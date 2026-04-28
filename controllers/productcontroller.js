import Product from "../models/Product.js";

/* ---------------- CATEGORY MAP (CJ + GROUP COMPATIBLE) ---------------- */
const categoryMap = {
  /* CJ / EXISTING SLUGS */
  "phones-accessories": "Phones & Accessories",
  "computer-office": "Computer & Office",
  "consumer-electronics": "Consumer Electronics",
  "mens-clothing": "Men’s Clothing",
  "womens-clothing": "Women’s Clothing",
  "bags-shoes": "Bags & Shoes",
  "jewelry-watches": "Jewelry & Watches",
  "beauty-health-hair": "Health, Beauty & Hair",
  "home-garden-furniture": "Home, Garden & Furniture",
  "home-improvement": "Home Improvement",
  "toys-kids-babies": "Toys, Kids & Babies",
  "sports-outdoors": "Sports & Outdoors",
  "automobiles-motorcycles": "Automobiles & Motorcycles",

  /* NEW GROUP ALIASES (FUTURE SAFE) */
  "electronics-gadgets": "Electronics & Gadgets",
  "fashion-apparel": "Fashion & Apparel",
  "beauty-personal-care": "Health, Beauty & Hair",
  "home-living": "Home, Garden & Furniture",
  "kids-toys": "Toys, Kids & Babies",
  "sports-fitness": "Sports & Outdoors",
  "automotive": "Automobiles & Motorcycles",
  "jewelry-accessories": "Jewelry & Watches",
};

/**
 * GET ALL PRODUCTS (FILTERING + PAGINATION)
 */
export const getAllProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      page = 1,
      limit = 20,
      minPrice,
      maxPrice,
    } = req.query;

    const query = {};

    /* 🔍 SEARCH */
    if (search && search.trim() !== "") {
      query.$text = { $search: search.trim() };
    }

    /* 📂 CATEGORY FILTER (ROBUST + FUTURE SAFE) */
    if (category) {
      const normalized = category.trim().toLowerCase();

      query.category = categoryMap[normalized] || category;
    }

    /* 💰 PRICE FILTER */
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    const skip = (Number(page) - 1) * Number(limit);

    const products = await Product.find(query)
      .skip(skip)
      .limit(Number(limit))
      .sort({ createdAt: -1 });

    const total = await Product.countDocuments(query);

    res.json({
      success: true,
      data: products,
      pagination: {
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    console.error("Error fetching products:", err.message);

    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};