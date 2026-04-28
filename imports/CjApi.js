import axios from "axios";
import getCJAccessToken from "./getCJAccessToken.js"; // cached token

const CJ_BASE_URL = "https://developers.cjdropshipping.com/api2.0/v1";

/**
 * Make a CJ API request with automatic token handling
 * @param {string} endpoint - CJ API endpoint (e.g., "/product/getProductList")
 * @param {object} data - POST body
 * @returns {object|null} - API response data
 */
export async function cjRequest(endpoint, data = {}) {
  const token = await getCJAccessToken(); // uses cached token
  if (!token) {
    console.error("❌ CJ token unavailable, request aborted.");
    return null;
  }

  try {
    const response = await axios.post(`${CJ_BASE_URL}${endpoint}`, data, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      timeout: 10000, // 10s timeout
    });

    return response.data;
  } catch (error) {
    console.error("❌ CJ API request failed:", endpoint);
    if (error.response) console.error("📦 Server response:", error.response.data);
    else if (error.request) console.error("📡 No response received:", error.request);
    else console.error("⚠️ Error message:", error.message);

    return null;
  }
}