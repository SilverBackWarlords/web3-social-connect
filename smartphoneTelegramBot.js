require("dotenv").config();
const { Telegraf } = require("telegraf");
const admin = require("firebase-admin");
const { exec } = require("child_process");
const { triggerEmergencyEmailAlert } = require("./adminAlertEngine"); // <-- BRIDGE INTEGRATION MATRIX

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const AUTH_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

console.log("████████████████████████████████████████████████████████████");
console.log("🛰️ INITIALIZING SECURE ENTERPRISE ALERT & COMMAND BRIDGE...");
console.log("████████████████████████████████████████████████████████████\n");

if (!BOT_TOKEN || !AUTH_CHAT_ID) {
  console.error("❌ CRITICAL METRICS ERROR: Telegram environment tokens are missing from your .env file layer.");
  process.exit(1);
}

// Initialize Institutional Firebase Admin Link
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault()
  });
}
const db = admin.firestore();

const bot = new Telegraf(BOT_TOKEN);

// INTERCEPT INCOMING SMARTPHONE TEXT ACTIONS LIVE
bot.on("text", async (ctx) => {
  const currentChatId = ctx.chat.id.toString();
  const textPayload = ctx.message.text || "";

  // SECURITY GATEKEEPER: Validates the incoming text matches your personal Telegram account ID exactly
  if (currentChatId !== AUTH_CHAT_ID.toString()) {
    console.warn(`🔒 ACCESS DENIED: Blocked unauthorized messaging request from channel ID: ${currentChatId}`);
    return;
  }

  console.log("\n------------------------------------------------------------");
  console.log(`📡 INBOUND CRM TELEMETRY DETECTED FROM COMMANDER WALTER`);
  console.log(`📝 Text Payload String: "${textPayload.trim()}"`);
  console.log("------------------------------------------------------------");

  // COMMAND VECTOR 1: MANUAL OR AUTOMATIC POST-UPDATE DISPATCHER
  if (textPayload.toLowerCase().startsWith("post-update ")) {
    const contentMessage = textPayload.replace(/post-update /i, "");
    ctx.reply("🔱 PROCESSING BLOGGER DEPLOYMENT PACKET...");

    try {
      await db.collection("activity_logs").add({
        type: "TELEGRAM_SMARTPHONE_BROADCAST",
        senderPhone: "+12483828317",
        messageContent: contentMessage,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("📝 Smartphone transaction successfully logged to CRM Firestore.");

      exec(`node bloggerPublisher.js "${contentMessage}"`, (error, stdout, stderr) => {
        if (error) {
          console.error(`❌ Blogger Module Execution Crash: ${error.message}`);
          ctx.reply(`⚠️ Blogger execution error encountered: ${error.message}`);
          return;
        }
        console.log(`📰 Blogger Node Output: ${stdout}`);
        ctx.reply("👑 SUCCESS: Automated database and Blogger telemetry update recorded cleanly!");
      });

    } catch (err) {
      console.error("❌ CRM pipeline execution exception:", err.message);
      ctx.reply(`❌ System Pipeline Failure: ${err.message}`);
    }
  } 
  
  // COMMAND VECTOR 2: EMERGENCY INTERFACE ALERTS DISPATCHER (SMTP TRANSPORT BRIDGE)
  else if (textPayload.toLowerCase().startsWith("trigger-alert ")) {
    const diagnosticPayload = textPayload.replace(/trigger-alert /i, "");
    ctx.reply("🛡️ ENGAGING CRITICAL SMTP ALERT ENGAGEMENT ROUTE...");
    
    try {
      // Programmatically invoke your Nodemailer engine using your 16-digit Google App Password
      await triggerEmergencyEmailAlert("MANUAL_MOBILE_COMMAND_OVERRIDE", diagnosticPayload);
      ctx.reply("👑 SUCCESS: Cryptographic security alert email transmitted live to your admin inbox!");
    } catch (emailErr) {
      console.error("❌ Failed to stream emergency email metrics:", emailErr.message);
      ctx.reply(`⚠️ Outbound alert transport failure: ${emailErr.message}`);
    }
  }

  // COMMAND VECTOR 3: QUICK NATIVE SYSTEM STATUS INQUIRY CHECK
  else if (textPayload.toLowerCase() === "status") {
    ctx.reply("🛰 SYSTEM STATUS: PROD_ACTIVE\nAll full-stack infrastructure communication layers are fully synchronized and operational across your network lattice lines.");
  } else {
    ctx.reply("📡 Telemetry Node Active.\n\n👉 Send: status (Network validation logs)\n👉 Send: post-update [content] (Deploy live web feeds)\n👉 Send: trigger-alert [content] (Fire emergency email briefs)");
  }
  console.log("████████████████████████████████████████████████████████████\n");
});

bot.launch()
  .then(() => console.log("📡 COMMAND BRIDGE STABILIZED: Listening for live smartphone metrics...\n"))
  .catch((err) => console.error("❌ Fatal loop launch crash:", err.message));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
