import nodemailer from "nodemailer";

const hasEmailCredentials =
  Boolean(process.env.EMAIL_USER) && Boolean(process.env.EMAIL_PASS);

const transporter = hasEmailCredentials
  ? nodemailer.createTransport({
      host: process.env.EMAIL_HOST || "smtp.gmail.com",
      port: Number(process.env.EMAIL_PORT || 587),
      secure: String(process.env.EMAIL_SECURE || "false") === "true",
      service:
        !process.env.EMAIL_HOST && !process.env.EMAIL_PORT ? "gmail" : undefined,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    })
  : null;

if (transporter) {
  transporter.verify((error) => {
    if (error) {
      console.error("Email server error:", error.message);
    } else {
      console.log("Email server ready");
    }
  });
}

export const sendEmail = async (to, subject, html) => {
  try {
    if (!transporter) {
      console.warn("Email skipped because EMAIL_USER or EMAIL_PASS is missing");
      return false;
    }

    const info = await transporter.sendMail({
      from: `"ABIB Store" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html,
    });

    console.log("Email sent:", info.messageId);
    return true;
  } catch (error) {
    console.error("Email failed:", error.message);
    return false;
  }
};
