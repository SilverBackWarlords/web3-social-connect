require("dotenv").config();
const { Telegraf } = require("telegraf");
const admin = require("firebase-admin");
const { exec } = require("child_process");

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const AUTH_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

console.log("████████████████████████████████████████████████████████████");
console.log("🛰️ INITIALIZING SECURE ENTERPRISE COMMAND BRIDGE ENGINE...");
console.log("████████████████████████████████████████████████████████████\n");

if (!BOT_TOKEN || !AUTH_CHAT_ID) {
  console.error("❌ CRITICAL METRICS ERROR: Telegram environment tokens are missing from your .env file layer.");
  process.exit(1);
}

// Initialize Institutional Firebase Admin CRM Ledger Logs Link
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

  if (currentChatId !== AUTH_CHAT_ID.toString()) {
    console.warn(`🔒 ACCESS DENIED: Blocked unauthorized messaging request from channel ID: ${currentChatId}`);
    return;
  }

  console.log("\n------------------------------------------------------------");
  console.log(`📡 INBOUND CRM TELEMETRY DETECTED FROM COMMANDER WALTER`);
  console.log(`📝 Text Payload String: "${textPayload.trim()}"`);
  console.log("------------------------------------------------------------");

  if (textPayload.toLowerCase().startsWith("post-update ")) {
    const contentMessage = textPayload.replace(/post-update /i, "");
    ctx.reply("🔱 PROCESSING BLOGGER DEPLOYMENT PACKET...");

    try {
      // 1. Log the text event natively into your secure Cloud Firestore CRM Activity Logs
      await db.collection("activity_logs").add({
        type: "TELEGRAM_SMARTPHONE_BROADCAST",
        senderPhone: "+12483828317",
        messageContent: contentMessage,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("📝 Smartphone transaction successfully logged to CRM Firestore.");

      // 2. Programmatically execute the file natively as an ES Module string package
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
  
  else if (textPayload.toLowerCase() === "status") {
    ctx.reply("🛰 SYSTEM STATUS: PROD_ACTIVE\nAll full-stack infrastructure communication layers are fully synchronized and operational across your network lattice lines.");
  } else {
    ctx.reply("📡 Telemetry Node Active.\n\n👉 Send: status (Check network armor logs)\n👉 Send: post-update [your content] (Deploy live web feeds)");
  }
  console.log("████████████████████████████████████████████████████████████\n");
});

bot.launch()
  .then(() => console.log("📡 COMMAND BRIDGE STABILIZED: Listening for live smartphone metrics...\n"))
  .catch((err) => console.error("❌ Fatal loop launch crash:", err.message));

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
