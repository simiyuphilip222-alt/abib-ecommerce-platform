import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const CJ_ACCESS_TOKEN = process.env.CJ_ACCESS_TOKEN;

async function testCJ() {
  try {
    const url = `https://developers.cjdropshipping.com/api/v1/products/list?access_token=${CJ_ACCESS_TOKEN}&page=1&limit=1`;
    const res = await axios.get(url);
    console.log(JSON.stringify(res.data, null, 2));
  } catch (err) {
    console.error("CJ API request failed:", err.message);
  }
}

testCJ();