import express from "express";
import { syncMarketplace } from "../controllers/marketplaceController.js";

const router = express.Router();

router.get("/sync", syncMarketplace);

export default router;