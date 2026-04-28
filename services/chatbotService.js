import Product from "../models/product.js";

export const chatbotReply = async (message) => {

  const msg = message.toLowerCase();

  // greeting
  if (msg.includes("hello") || msg.includes("hi")) {
    return { text: "Hello 👋 How can I help you find a product today?" };
  }

  if (msg.includes("cheap") || msg.includes("low price")) {

    const products = await Product.find().sort({ price: 1 }).limit(5);

    return {
      text: "Here are some affordable products:",
      products
    };

  }

  if (msg.includes("shoes")) {

    const products = await Product.find({
      name: { $regex: "shoes", $options: "i" }
    }).limit(5);

    return {
      text: "Here are some shoes you may like:",
      products
    };

  }

  if (msg.includes("laptop")) {

    const products = await Product.find({
      name: { $regex: "laptop", $options: "i" }
    }).limit(5);

    return {
      text: "Here are laptops available in the store:",
      products
    };

  }

  // default response
  return {
    text: "I can help you find products. Try asking something like 'cheap shoes' or 'red jacket'."
  };

};