import axios from "axios";
import dotenv from "dotenv";
import { cjQueue } from "../queues/cjQueue.js";
import { connection } from "../config/redis.js";

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;

const PAGE_SIZE = 50;
const MAX_PAGES = 1000;

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

function isValid(item) {
  return item?.pid && (item?.productName || item?.productNameEn);
}

function transform(item) {
  return {
    externalId: item.pid,

    name: item.productNameEn || item.productName,
    category: item.categoryName,

    description: item.productDescEn || item.productDesc,

    price: item.sellPrice || 0,
    comparePrice: item.marketPrice || null,
    currency: "USD",

    images: item.productImageList || [],
    thumbnail: item.productImage || null,

    video: item.videoUrl || item.productVideo || null,

    stock: item.stock || item.inventory || 0,

    shipping: {
      fee: item.shippingFee || 0,
      from: item.shippingFrom || null,
      to: item.shippingTo || null,
    },

    rating: item.rating || 0,
    totalReviews: item.reviewCount || 0,
    soldcount: item.sales || 0,

    variants: item.variants || [],

    tags: [],

    overview: item.overview || null,

    productInfo: {
      material: item.material || null,
      weight: item.weight || null,
      dimensions: item.dimensions || null,
      origin: item.origin || null,
    },

    source: {
      name: "CJ",
      productId: item.pid,
    },
  };
}

async function fetch(page) {
  try {
    const res = await axios.get(
      "https://developers.cjdropshipping.com/api2.0/v1/product/list",
      {
        headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
        params: {
          pageNum: page,
          pageSize: PAGE_SIZE,
          language: "en",
        },
      }
    );

    return res?.data?.data?.list || [];
  } catch (err) {
    console.log(`Page ${page} failed`);
    return [];
  }
}

async function run() {
  console.log("🚀 Producer started");

  let total = 0;
  const seen = new Set();

  for (let page = 1; page <= MAX_PAGES; page++) {
    const products = await fetch(page);

    if (!products.length) break;

    const jobs = products
      .filter(isValid)
      .map((p) => {
        if (seen.has(p.pid)) return null;
        seen.add(p.pid);

        return {
          name: "process-product",
          data: { product: transform(p) },
          opts: {
            attempts: 3,
            backoff: { type: "exponential", delay: 2000 },
            removeOnComplete: true,
          },
        };
      })
      .filter(Boolean);

    await cjQueue.addBulk(jobs);

    total += jobs.length;

    console.log(`Page ${page} → ${total} queued`);

    await delay(1200);
  }

  console.log(`✅ Done: ${total}`);
  process.exit(0);
}

run();