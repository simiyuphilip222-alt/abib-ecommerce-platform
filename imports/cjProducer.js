import { cjQueue } from "../queues/cjQueue.js";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;

async function fetchCJProducts(page) {
  const res = await axios.get(
    "https://developers.cjdropshipping.com/api2.0/v1/product/list",
    {
      headers: { "CJ-Access-Token": CJ_ACCESS_TOKEN },
      params: { pageNum: page, pageSize: 50, language: "en" },
    }
  );

  return res?.data?.data?.list || [];
}

async function runProducer() {
  let page = 1;

  while (true) {
    const products = await fetchCJProducts(page);
    if (!products.length) break;

    for (const item of products) {
      await cjQueue.add("process-product", {
        item,
      });
    }

    console.log(`📦 Queued page ${page}`);
    page++;
  }

  console.log("🚀 All products queued");
}

runProducer();