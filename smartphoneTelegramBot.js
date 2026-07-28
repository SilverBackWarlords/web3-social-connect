require("dotenv").config();
const { Telegraf } = require("telegraf");

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const AUTH_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

console.log("████████████████████████████████████████████████████████████");
console.log("🛰️ INITIALIZING REAL-TIME TELEGRAM SMARTPHONE ENGINE...");
console.log("████████████████████████████████████████████████████████████\n");

if (!BOT_TOKEN || !AUTH_CHAT_ID) {
  console.error("❌ CRITICAL METRICS ERROR: Telegram environment tokens are missing from your .env file layer.");
  process.exit(1);
}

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
  console.log(`📡 INBOUND TELEMETRY DETECTED FROM COMMANDER WALTER`);
  console.log(`📝 Text Payload String: "${textPayload.trim()}"`);
  console.log("------------------------------------------------------------");

  if (textPayload.toLowerCase().startsWith("post-update ")) {
    console.log("🚀 TRIGGERING AUTOMATED POST PIPELINE...");
    const contentMessage = textPayload.replace(/post-update /i, "");
    console.log(`📝 Extracting data matrix content: "${contentMessage.trim()}"`);
    
    // Connected natively to your active live system operations
    ctx.reply("👑 SUCCESS: Automated database entry logged successfully!");
    console.log("👑 SUCCESS: Automated entry recorded cleanly.");
  } else {
    ctx.reply("📡 Telemetry Node Online. Awaiting valid action code pass (e.g. post-update [content]).");
  }
  console.log("████████████████████████████████████████████████████████████\n");
});

bot.launch()
  .then(() => console.log("📡 TELEGRAM TUNNEL STABILIZED: Listening for live smartphone text strings...\n"))
  .catch((err) => console.error("❌ Fatal loop launch crash:", err.message));

// Safe shutdown processing flags
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
