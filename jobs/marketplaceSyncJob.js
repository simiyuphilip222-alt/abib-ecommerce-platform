import cron from "node-cron";
import { syncToMarketplace } from "../services/marketplaceService.js";

// Run every hour
cron.schedule("0 * * * *", async () => {
  console.log("Running scheduled marketplace sync...");
  await syncToMarketplace();
});