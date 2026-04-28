export const welcomeEmail = (name, appUrl) => {
  return `
  <div style="font-family: Arial, sans-serif; max-width:600px;margin:auto;padding:20px;">

    <h2 style="color:#27ae60;">Welcome to ABIB 🎉</h2>

    <p>Hello ${name || "User"},</p>

    <p>Your account has been verified successfully.</p>

    <div style="margin:30px 0;">
      <a href="${appUrl}"
        style="background:#27ae60;color:#fff;padding:12px 20px;text-decoration:none;border-radius:5px;">
        Start Shopping
      </a>
    </div>

    <p>We’re glad to have you onboard.</p>

    <hr />
    <small>ABIB Store • Welcome Team</small>
  </div>
  `;
};