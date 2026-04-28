import { aiProductSearch } from "../services/aiSearchService.js";

export const searchProducts = async (req, res) => {

  try {

    const { query } = req.query;

    if (!query) {
      return res.status(400).json({ message: "Search query required" });
    }

    const products = await aiProductSearch(query);

    res.json(products);

  } catch (error) {

    res.status(500).json({
      message: "Search failed",
      error: error.message
    });

  }

};