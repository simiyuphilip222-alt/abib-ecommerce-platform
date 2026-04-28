import axios from "axios";

const CJ_API_URL = "https://developers.cjdropshipping.com/api2"; // base URL
const CJ_API_KEY = process.env.CJ_API_KEY;

// Axios instance for CJ API
const cjAxios = axios.create({
  baseURL: CJ_API_URL,
  headers: {
    "Content-Type": "application/json",
    // CJ now accepts a single key as both api-key and api-secret
    "api-key": CJ_API_KEY,
    "api-secret": CJ_API_KEY
  },
});

// Fetch product list
export const fetchProducts = async () => {
  try {
    const res = await cjAxios.get("/products");
    return res.data.products || []; 
  } catch (err) {
    console.error("Error fetching CJ products:", err.response?.data || err.message);
    return [];
  }
};

// Get product details by ID
export const getProductDetails = async (productId) => {
  try {
    const res = await cjAxios.get(`/products/${productId}`);
    return res.data.product || null;
  } catch (err) {
    console.error("Error fetching product details:", err.response?.data || err.message);
    return null;
  }
};

// Create an order
export const createOrder = async (orderData) => {
  try {
    const res = await cjAxios.post("/orders", orderData);
    return res.data;
  } catch (err) {
    console.error("Error creating CJ order:", err.response?.data || err.message);
    return null;
  }
};

// Track shipment
export const trackOrder = async (orderId) => {
  try {
    const res = await cjAxios.get(`/orders/${orderId}/tracking`);
    return res.data.tracking || null;
  } catch (err) {
    console.error("Error tracking order:", err.response?.data || err.message);
    return null;
  }
};