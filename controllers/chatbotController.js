import { chatbotReply } from "../services/chatbotService.js";

export const chat = async (req, res) => {

  try {

    const { message } = req.body;

    const response = await chatbotReply(message);

    res.json(response);

  } catch (error) {

    res.status(500).json({
      message: "Chatbot error",
      error: error.message
    });

  }

};