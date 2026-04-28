export const sendContactEmail = async (req, res) => {
  const { name, email, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and message are required.",
    });
  }

  console.log("Contact request received", {
    name,
    email,
    message,
    receivedAt: new Date().toISOString(),
  });

  return res.json({
    success: true,
    message: "Contact request received.",
  });
};
