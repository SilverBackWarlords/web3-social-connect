require("dotenv").config();
const express = require("express");
const admin = require("firebase-admin");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const axios = require("axios");

// 🦍 Initialize Institutional Firebase Admin Engine
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault()
  });
}
const db = admin.firestore();

const app = express();
const PORT = process.env.PORT || 8080;

console.log("🚀 Initializing Sovereign Revenue Gateway Core...");

// Capture raw request payloads for strict Stripe signature validation checks
app.post("/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const sig = req.headers["stripe-signature"];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    // Cryptographically authenticate that the payload originated directly from Stripe's global nodes
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error(`❌ Cryptographic Handshake Failed: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Intercept completed user payments ($25, $49, $100 price marker tiers)
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    
    const amountPaidUSD = (session.amount_total / 100).toFixed(2);
    const clientWallet = session.metadata.walletAddress || "0x0000000000000000000000000000000000000000";
    const transactionId = session.id;

    console.log(`\n💰 Payment Clearance Verified: $${amountPaidUSD} USD from node ${clientWallet}`);

    try {
      // 1. Audit and write the payment record directly to your hardened Firestore collection logs
      await db.collection("activity_logs").add({
        type: "STRIPE_REVENUE_INFLOW",
        amountUSD: parseFloat(amountPaidUSD),
        wallet: clientWallet,
        txId: transactionId,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("📝 Payment ledger audit entry successfully logged to Cloud Firestore.");

      // 2. In-place injection: Push a live production alert directly to your Telegram Bot
      const tgToken = process.env.TELEGRAM_BOT_TOKEN;
      const tgChatId = process.env.TELEGRAM_CHAT_ID;
      
      if (tgToken && tgChatId) {
        const tgMessage = encodeURIComponent(
          `🔱 *RCS REVENUE INFLOW REVEALED*\n\n` +
          `💰 *Amount Cleared:* $${amountPaidUSD} USD\n` +
          `🏦 *Treasury Allocation:* ACH settlement queued for Mercury Account.\n` +
          `🦍 *Identity Link:* Node [${clientWallet.substring(0, 6)}...] is now 100% ACTIVE.`
        );
        await axios.post(`https://telegram.org{tgToken}/sendMessage?chat_id=${tgChatId}&text=${tgMessage}&parse_mode=Markdown`);
        console.log("📡 Encrypted payment alert pushed straight to Telegram Bot Engine.");
      }

    } catch (dbError) {
      console.error("❌ Failed to finalize transaction node upgrade loops:", dbError);
    }
  }

  // Inform Stripe's delivery server network that the event was processed securely
  res.json({ received: true });
});

// Stand up your sovereign payment interface listener
app.listen(PORT, () => {
  console.log(`🚀 Sovereign Stripe Webhook Server listening live via /webhook on Port: ${PORT}\n`);
});
