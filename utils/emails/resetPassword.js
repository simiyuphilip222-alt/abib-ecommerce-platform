export const resetPasswordEmail = (name, resetUrl) => {
  return `
  <div style="font-family: Arial, sans-serif; max-width:600px;margin:auto;padding:20px;">

    <h2 style="color:#e74c3c;">Reset your password</h2>

    <p>Hello ${name || "User"},</p>

    <p>We received a request to reset your password.</p>

    <div style="margin:30px 0;">
      <a href="${resetUrl}"
        style="background:#e74c3c;color:#fff;padding:12px 20px;text-decoration:none;border-radius:5px;">
        Reset Password
      </a>
    </div>

    <p>This link expires in <strong>1 hour</strong>.</p>

    <hr />
    <small>ABIB Store • Security System</small>
  </div>
  `;
};