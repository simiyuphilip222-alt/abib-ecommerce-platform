import { generateTags } from "../services/tagService.js";

export async function tagProduct(req, res) {
  try {
    const { productId } = req.params;

    if (!productId) {
      return res.status(400).json({
        success: false,
        error: "productId is required",
      });
    }

    const tags = await generateTags(productId);

    return res.json({
      success: true,
      tags: tags || [],
    });
  } catch (err) {
    console.error("Tag generation error:", err);

    return res.status(500).json({
      success: false,
      error: err.message || "Internal server error",
    });
  }
}