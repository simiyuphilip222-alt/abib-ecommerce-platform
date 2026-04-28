export const verifyEmail = (name, verificationUrl) => {
  return `
  <div style="font-family: Arial, sans-serif; max-width:600px;margin:auto;padding:20px;">

    <h2 style="color:#2c3e50;">Verify your ABIB account</h2>

    <p>Hello ${name || "User"},</p>

    <p>Please verify your email to activate your account.</p>

    <div style="margin:30px 0;">
      <a href="${verificationUrl}"
        style="background:#007bff;color:#fff;padding:12px 20px;text-decoration:none;border-radius:5px;">
        Verify Account
      </a>
    </div>

    <p>This link expires in <strong>1 hour</strong>.</p>

    <hr />
    <small>ABIB Store • Secure System</small>
  </div>
  `;
};