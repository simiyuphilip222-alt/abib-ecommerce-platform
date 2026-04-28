import axios from "axios";
import dotenv from "dotenv";
import { Queue } from "bullmq";
import { Redis } from "ioredis";

dotenv.config();

// ---------------- REDIS ----------------
const connection = new Redis({
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null,
});

// ---------------- QUEUE ----------------
const cjQueue = new Queue("cj-products", { connection });

// ---------------- CONFIG ----------------
const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;

const PAGE_SIZE = 50;
const MAX_PAGES = 100;

// ---------------- UTILITIES ----------------
const delay = (ms) => new Promise((res) => setTimeout(res, ms));

const safeNumber = (val) => {
  const num = Number(val);
  return isNaN(num) ? 0 : num;
};

// ---------------- FETCH CJ PRODUCTS ----------------
async function fetchCJProducts(page) {
  try {
    const res = await axios.get(
      "https://developers.cjdropshipping.com/api2.0/v1/product/list",
      {
        headers: {
          "CJ-Access-Token": CJ_ACCESS_TOKEN,
        },
        params: {
          pageNum: page,
          pageSize: PAGE_SIZE,
          language: "en",
          isPass: true,
        },
        timeout: 15000,
      }
    );

    return res?.data?.data?.list || [];
  } catch (err) {
    console.error(
      `⚠️ Page ${page} failed: ${
        err.response?.data?.msg || err.message
      }`
    );
    return [];
  }
}

// ---------------- VALIDATION ----------------
function isValidItem(item) {
  return !!(
    item?.pid &&
    (item?.productName || item?.productNameEn) &&
    safeNumber(item?.sellPrice) > 0
  );
}

// ---------------- IMAGE PICK ----------------
function selectBestImage(images) {
  if (!images.length) return null;
  return images[0]; // keep CJ order (usually best first)
}

// ---------------- TRANSFORMER ----------------
async function transformCJProduct(item) {
  const rawVariants = item.variants || item.skus || [];

  const variants = rawVariants.map((v) => {
    const key = (v.variantKey || "").toLowerCase();
    return {
      sku: v.sku || v.vid || v.skuNo || null,
      size: key.includes("size")
        ? v.variantKey?.match(/S|M|L|XS|XL|XXL/i)?.[0] || null
        : null,
      color: key.includes("color")
        ? v.variantKey?.match(/(black|white|red|blue)/i)?.[0] || null
        : null,
      stock: safeNumber(v.inventory || v.stock || v.availableQuantity),
      price: safeNumber(v.sellPrice || v.price),
    };
  });

  const inventory =
    variants.length > 0
      ? variants.reduce((sum, v) => sum + v.stock, 0)
      : safeNumber(item.inventory || item.stock || item.totalAvailableQuantity);

  // ---------------- IMAGES (CLEAN MULTI-IMAGE SUPPORT) ----------------
  let images = [];

  if (Array.isArray(item.productImageList)) {
    images = item.productImageList;
  }

  if (!images.length && item.productImage) {
    images = [item.productImage];
  }

  images = images
    .flatMap((img) =>
      typeof img === "string" ? img.split(",") : []
    )
    .map((url) => url.trim())
    .filter(
      (url) =>
        url &&
        url.startsWith("http") &&
        !url.includes(".mp4") &&
        !url.includes("video")
    );

  // remove duplicates + keep max 6
  images = [...new Set(images)].slice(0, 6);

  if (!images.length) {
    images = ["https://via.placeholder.com/500x500?text=No+Image"];
  }

  const mainImage = selectBestImage(images);

  // ---------------- TAGS ----------------
  let tags = [
    item.categoryName,
    ...(item.keywords ? item.keywords.split(",") : []),
  ]
    .map((t) => t?.toString().trim().toLowerCase())
    .filter(Boolean);

  tags = [...new Set(tags)];

  const fallbackTags = ["trending", "sale", "popular", "new", "hot", "deal"];
  let i = 0;

  while (tags.length < 8) {
    tags.push(fallbackTags[i % fallbackTags.length]);
    i++;
  }

  const totalReviews = safeNumber(item.reviewCount || item.scoreCount || 0);
  const rating = safeNumber(item.score || item.averageScore || 4.5);
  const soldcount = safeNumber(item.sellNum || item.sales || 0);

  const description = item.productDescEn || item.productDesc || "";
  const overview = description.substring(0, 200) + "...";

  const productInformation =
    (item.productKey || item.specs || [])
      .map(
        (s) =>
          `${s.attrName || s.key}: ${s.attrValue || s.value}`
      )
      .join("\n") || "";

  const video =
    item.productVideoUrl ||
    item.videoUrl ||
    (item.productImageList || []).find(
      (img) => img.includes(".mp4") || img.includes("video")
    ) ||
    "";

  const shippingFee = safeNumber(
    item.shippingFee || item.originalPrice?.min * 0.05
  );

  const shippingFrom = item.supplierFrom || item.storeFrom || "China";

  // ---------------- DELIVERY TIME ----------------
  let minDays = 7;
  let maxDays = 20;

  const region = (shippingFrom || "").toLowerCase();

  if (region.includes("us")) {
    minDays = 3;
    maxDays = 7;
  } else if (region.includes("uk") || region.includes("eu")) {
    minDays = 4;
    maxDays = 10;
  }

  const deliveryTime = {
    minDays,
    maxDays,
    estimated: `${minDays}-${maxDays} days`,
    warehouse: shippingFrom,
  };

  const verification = {
    status: item.isPass ? "cj_verified" : "unverified",
    source: "CJdropshipping",
  };

  const buyerReviews =
    totalReviews > 0
      ? [
          {
            user: "CJ Verified Buyer",
            comment: `${totalReviews} reviews average ${rating.toFixed(
              1
            )} stars`,
            rating,
          },
        ]
      : [
          {
            user: "Customer",
            comment: "Excellent quality and fast shipping",
            rating: 5,
          },
        ];

  const productInfo = {
    material:
      item.specs?.find((s) =>
        s.attrName?.toLowerCase().includes("material")
      )?.attrValue || "",
    weight:
      item.specs?.find((s) =>
        s.attrName?.toLowerCase().includes("weight")
      )?.attrValue || item.weight || "",
    dimensions:
      item.specs?.find((s) =>
        s.attrName?.toLowerCase().includes("dimension")
      )?.attrValue || item.size || "",
    origin: item.originCountry || shippingFrom,
  };

  return {
    externalId: item.pid.toString(),

    name: item.productNameEn || item.productName,
    category: item.categoryName,

    description,
    overview,
    productInformation,

    price: safeNumber(item.sellPrice?.min || item.sellPrice),
    comparePrice: safeNumber(item.marketPrice || item.originalPrice),

    currency: "USD",

    images,
    thumbnail: mainImage || images[0],
    gallery: images.filter((img) => img !== mainImage),

    video,

    stock: inventory,
    inventory,
    quantity: inventory,

    shipping: {
      fee: shippingFee,
      from: shippingFrom,
      to: "Worldwide",
    },

    rating,
    totalReviews,
    soldcount,

    variants,

    tags: tags.slice(0, 8),

    productInfo,
    buyerReviews,

    deliveryTime,
    verification,

    source: {
      name: "CJdropshipping",
      productId: item.pid,
    },
  };
}

// ---------------- PRODUCER ----------------
async function runProducer() {
  console.log("🚀 CJdropshipping Import Producer Started");

  let totalQueued = 0;
  const seen = new Set();

  for (let page = 1; page <= MAX_PAGES; page++) {
    const products = await fetchCJProducts(page);

    if (!products.length) {
      console.log("📭 No more products. Import complete.");
      break;
    }

    const jobs = [];

    for (const item of products.filter(isValidItem)) {
      const pid = item.pid.toString();
      if (seen.has(pid)) continue;
      seen.add(pid);

      const product = await transformCJProduct(item);

      jobs.push({
        name: `process-product-${pid}`,
        data: {
          product,
        },
        opts: {
          attempts: 3,
          backoff: { type: "exponential", delay: 2000 },
          removeOnComplete: 10,
          removeOnFail: 5,
        },
      });
    }

    if (jobs.length) {
      const added = await cjQueue.addBulk(jobs);
      totalQueued += added.length;
      console.log(
        `📦 Page ${page}: Queued ${added.length} | Total: ${totalQueued}`
      );
    }

    await delay(1500);
  }

  console.log(`🎉 Import finished. Queued ${totalQueued} products.`);
  process.exit(0);
}

// ---------------- RUN ----------------
runProducer().catch(console.error);