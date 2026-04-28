const Wishlist = require("../models/Wishlist");

/**
 * ❤️ GET USER WISHLIST
 */
const getWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({ userId: req.user._id }).populate(
      "items.productId"
    );

    if (!wishlist) {
      return res.json({ userId: req.user._id, items: [] });
    }

    res.json(wishlist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * ➕ ADD TO WISHLIST
 */
const addToWishlist = async (req, res) => {
  try {
    const { productId } = req.body;

    let wishlist = await Wishlist.findOne({ userId: req.user._id });

    // If no wishlist exists, create one
    if (!wishlist) {
      wishlist = new Wishlist({
        userId: req.user._id,
        items: [],
      });
    }

    // Prevent duplicates
    const exists = wishlist.items.find(
      (item) => item.productId.toString() === productId
    );

    if (exists) {
      return res.status(400).json({ message: "Product already in wishlist" });
    }

    wishlist.items.push({ productId });

    await wishlist.save();

    res.json({ message: "Added to wishlist", wishlist });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * ❌ REMOVE FROM WISHLIST
 */
const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;

    const wishlist = await Wishlist.findOne({ userId: req.user._id });

    if (!wishlist) {
      return res.status(404).json({ message: "Wishlist not found" });
    }

    wishlist.items = wishlist.items.filter(
      (item) => item.productId.toString() !== productId
    );

    await wishlist.save();

    res.json({ message: "Removed from wishlist", wishlist });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};