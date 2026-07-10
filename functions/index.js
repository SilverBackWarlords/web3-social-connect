const functions = require("firebase-functions");
const admin = require("firebase-admin");
const express = require("express");

// 🦍 Initialize Institutional Firebase Admin Engine
if (!admin.apps.length) {
  admin.initializeApp();
}
const db = admin.firestore();
const app = express();

console.log("🚀 Initializing Sovereign Serverless Revenue Gateway Core...");

// Capture raw request payloads for strict Stripe signature validation checks
app.post("/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  // ⚡ LAZY INITIALIZATION: Instantiated only inside the active request runtime thread
  const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
  
  const sig = req.headers["stripe-signature"];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    // Cryptographically authenticate that the payload originated directly from Stripe's global nodes
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error(`❌ Cloud Cryptographic Handshake Failed: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Intercept completed user payments ($25, $49, $100 price marker tiers)
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const amountPaidUSD = (session.amount_total / 100).toFixed(2);
    const clientWallet = session.metadata.walletAddress || "0x0000000000000000000000000000000000000000";
    const transactionId = session.id;

    console.log(`💰 [Serverless Inflow] Verified: $${amountPaidUSD} USD from node ${clientWallet}`);

    try {
      // Audit and write the payment record directly to your hardened Firestore collection logs
      await db.collection("activity_logs").add({
        type: "STRIPE_REVENUE_INFLOW",
        amountUSD: parseFloat(amountPaidUSD),
        wallet: clientWallet,
        txId: transactionId,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("📝 Payment ledger entry successfully committed to serverless Firestore.");
    } catch (dbError) {
      console.error("❌ Cloud DB execution error:", dbError);
    }
  }

  // Inform Stripe's delivery server network that the event was processed securely
  res.json({ received: true });
});

// 🌐 Export the Express app as a fully autonomous regional HTTPS Cloud Function
exports.stripeRevenueGateway = functions.https.onRequest(app);
