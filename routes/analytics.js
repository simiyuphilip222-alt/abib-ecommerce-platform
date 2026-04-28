import express from "express";
import AnalyticsEvent from "../models/AnalyticsEvent.js";

const router = express.Router();

/**
 * ======================================================
 * 🟢 ONLINE USERS (last 5 minutes)
 * ======================================================
 */
router.get("/online", async (req, res) => {
  try {
    const since = new Date(Date.now() - 5 * 60 * 1000);

    const sessions = await AnalyticsEvent.distinct("sessionId", {
      createdAt: { $gte: since },
    });

    res.json({ online: sessions.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch online users" });
  }
});

/**
 * ======================================================
 * 📊 TIME RANGE STATS
 * ======================================================
 */
router.get("/:range", async (req, res) => {
  try {
    const { range } = req.params;

    const map = {
      "24h": 1,
      "7d": 7,
      "30d": 30,
      "6m": 180,
      "1y": 365,
      "5y": 365 * 5,
    };

    const days = map[range] || 1;

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const sessions = await AnalyticsEvent.distinct("sessionId", {
      createdAt: { $gte: since },
    });

    res.json({
      range,
      users: sessions.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch analytics range" });
  }
});

/**
 * ======================================================
 * 📡 EVENT TRACKING (NEW - CORE FOR AI FEED)
 * ======================================================
 * This powers:
 * - TikTok feed ranking
 * - Recommendations
 * - Trending products
 */
router.post("/event", async (req, res) => {
  try {
    const {
      sessionId,
      userId,
      type, // view | click | add_to_cart | purchase
      productId,
      category,
      metadata,
    } = req.body;

    if (!sessionId || !type) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    await AnalyticsEvent.create({
      sessionId,
      userId: userId || null,
      type,
      productId: productId || null,
      category: category || null,
      metadata: metadata || {},
      createdAt: new Date(),
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Analytics event error:", err);
    res.status(500).json({ error: "Failed to record event" });
  }
});

/**
 * ======================================================
 * 🔥 BASIC AFFINITY SCORES (FOR RECOMMENDATIONS)
 * ======================================================
 * This is your first step toward:
 * - Netflix style recommendations
 * - TikTok feed ranking
 */
router.get("/affinity/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    const events = await AnalyticsEvent.find({ userId });

    const scores = {};

    for (const event of events) {
      const key = event.productId || event.category;
      if (!key) continue;

      let weight = 1;

      if (event.type === "view") weight = 1;
      if (event.type === "click") weight = 3;
      if (event.type === "add_to_cart") weight = 5;
      if (event.type === "purchase") weight = 10;

      scores[key] = (scores[key] || 0) + weight;
    }

    const ranked = Object.entries(scores)
      .sort((a, b) => b[1] - a[1])
      .map(([key, score]) => ({ key, score }));

    res.json({ userId, recommendations: ranked });
  } catch (err) {
    res.status(500).json({ error: "Failed to compute affinity" });
  }
});

export default router;