import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const CJ_EMAIL = process.env.CJ_EMAIL;
const CJ_API_KEY = process.env.CJ_API_KEY;

// In-memory cache
let cachedToken = null;
let tokenExpiry = null; // timestamp in ms

export default async function getCJAccessToken() {
  const now = Date.now();

  // Return cached token if still valid
  if (cachedToken && tokenExpiry && now < tokenExpiry) {
    console.log("🟢 Using cached CJ token");
    return cachedToken;
  }

  console.log("🚀 Requesting new CJ token...");
  console.log("📧 Email:", CJ_EMAIL);
  console.log("🔑 API Key:", CJ_API_KEY ? "Loaded ✅" : "Missing ❌");

  try {
    const response = await axios.post(
      "https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken",
      { email: CJ_EMAIL, password: CJ_API_KEY },
      { timeout: 10000 } // 10s timeout
    );

    if (response.data && response.data.access_token) {
      cachedToken = response.data.access_token;

      // Set expiry 55 minutes from now (slightly before actual expiry for safety)
      tokenExpiry = now + 55 * 60 * 1000;

      console.log("✅ New CJ token acquired");
      return cachedToken;
    } else {
      console.log("❌ CJ response missing access_token:", response.data);
      return null;
    }

  } catch (error) {
    console.log("❌ ERROR fetching CJ token");

    if (error.response) console.log("📦 Server responded:", error.response.data);
    else if (error.request) console.log("📡 No response received:", error.request);
    else console.log("⚠️ General error:", error.message);

    return null;
  }
}