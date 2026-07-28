require("dotenv").config();
const nodemailer = require("nodemailer");

/**
 * ENTERPRISE MAIL DISPATCHER: Transmits instant cryptographic alerts to your smartphone terminal
 */
async function triggerEmergencyEmailAlert(alertType, rawSystemDetails) {
  console.log("████████████████████████████████████████████████████████████");
  console.log("🛰️ INITIALIZING ENTERPRISE SECURITY ALERT ENGINE...");

  const userEmail = process.env.ADMIN_ALERT_EMAIL;
  const appPassword = process.env.ADMIN_ALERT_APP_PASS;

  if (!userEmail || !appPassword) {
    console.error("❌ SMTP GATEWAY CRASH: Outbound credentials missing from your .env vault layer.");
    console.log("████████████████████████████████████████████████████████████");
    return;
  }

  // Configure high-security Google Workspace SMTP transport channels natively over Port 465
  const mailTransport = nodemailer.createTransport({
    service: "gmail",
    auth: { user: userEmail, pass: appPassword }
  });

  const layoutPayload = {
    from: `"🛡️ RCS LATTICE SECURITY" <${userEmail}>`,
    to: userEmail,
    subject: `🚨 CRITICAL SECURITY TELEMETRY BRIEFING: [${alertType}]`,
    html: `
      <div style="font-family: monospace; background: #05070a; color: #ffffff; padding: 25px; border: 2px solid #e64949; border-radius: 8px;">
        <h2 style="color: #e64949; margin-top: 0; letter-spacing: 1px;">🛰️ INSTANT LATTICE COMMAND RESPONSE ALERT</h2>
        <p style="color: #848e9c; font-size: 12px;">DUNS Trace Node Reference Identifier: 064164611</p>
        <hr style="border: 0; border-top: 1px dashed #1e2530; margin: 20px 0;" />
        <p style="font-size: 14px; font-weight: bold;">Alert Classification Vector:</p>
        <p style="background: #120507; border: 1px solid #e64949; padding: 12px; color: #ff5555; border-radius: 4px;">${alertType}</p>
        <p style="font-size: 14px; font-weight: bold; margin-top: 20px;">Cryptographic Diagnostic Metrics Payload:</p>
        <pre style="background: #0a0b0d; padding: 15px; border: 1px solid #1e2229; color: #39ff14; overflow-x: auto; border-radius: 4px;">${rawSystemDetails}</pre>
        <hr style="border: 0; border-top: 1px dashed #1e2530; margin: 20px 0;" />
        <p style="color: #484f59; font-size: 11px; margin-bottom: 0;">This automated signal broadcast was triggered programmatically from your Chromebook container session proxy routers.</p>
      </div>
    `
  };

  try {
    const resultReceipt = await mailTransport.sendMail(layoutPayload);
    console.log(`\n👑 SMTP OUTBOUND HANDSHAKE 100% SUCCESSFUL!`);
    console.log(`📧 Secure Transaction ID Token: ${resultReceipt.messageId}\n`);
  } catch (err) {
    console.error("❌ SMTP GATEWAY ENCOUNTERED TRANSMISSION CRASH:", err.message);
  } finally {
    console.log("████████████████████████████████████████████████████████████");
  }
}

// Module Export assignment for your live smartphoneTelegramBot interface connections
module.exports = { triggerEmergencyEmailAlert };

// Test fire the notification channel automatically on local initialization file load pass
if (require.main === module) {
  triggerEmergencyEmailAlert("TEST_ALPHA_STAGING_INITIALIZATION", "System configurations active. Secure SMTP network routing lines operating normally on port 465.");
}
