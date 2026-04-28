import { syncToMarketplace } from "../services/marketplaceService.js";

export async function syncMarketplace(req, res) {
  try {
    await syncToMarketplace();
    res.json({ success: true, message: "Marketplace sync executed" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}