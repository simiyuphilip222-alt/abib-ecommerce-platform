import AnalyticsEvent from "../models/AnalyticsEvent.js";

export const trackVisitors = async (req, res, next) => {
  try {
    const sessionId =
      req.headers["x-session-id"] || Math.random().toString(36).substring(7);

    await AnalyticsEvent.create({
      sessionId,
      event: "visit",
    });
  } catch (err) {
    console.log("Analytics error:", err.message);
  }

  next();
};