const functions = require("firebase-functions");
const admin = require("firebase-admin");
const stripe = require("stripe")(functions.config().stripe ? functions.config().stripe.secret : "sk_live_PLACEHOLDER_KEY_DO_NOT_HARDCODE_TRUE_KEY");

admin.initializeApp();
const db = admin.firestore();

// 🔒 SECURE STRIPE WEBHOOK ENDPOINT: Listens for verified incoming checkout settlement loops 24/7
exports.processStripePaymentInflow = functions.https.onRequest(async (req, res) => {
  const sig = req.headers["stripe-signature"];
  const endpointSecret = functions.config().stripe ? functions.config().stripe.webhook_secret : "whsec_PLACEHOLDER";
  
  let event;
  try {
    // Verifies cryptographically that this payload originated directly from Stripe firewalls
    event = stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret);
  } catch (err) {
    console.error("❌ Cryptographic verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle successful credit card swipe checkouts exclusively
  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    
    // Extract custom parameters passed during the user checkout tunnel initialization
    const targetWalletAddress = session.metadata && session.metadata.walletAddress ? session.metadata.walletAddress.toLowerCase() : null;
    const paidAmount = session.amount_total / 100; // Converts standard cents values to absolute fiat USD

    if (targetWalletAddress) {
      try {
        const userRef = db.collection("users").doc(targetWalletAddress);
        
        // Overwrite the account node database profile values programmatically in real-time
        await userRef.set({
          nodeStatus: "ACTIVE_PAID_NODE",
          walletAddress: targetWalletAddress,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        }, { merge: true });

        // Simultaneously log metadata to populate your UI activity stream metrics logs
        await db.collection("activity_logs").add({
          timestamp: admin.firestore.FieldValue.serverTimestamp(),
          type: "STRIPE_INFLOW",
          amountUSD: paidAmount.toFixed(2),
          message: `Verified settlement: $${paidAmount.toFixed(2)} USD from network node link.`
        });

        console.log(`✅ System Whitelisted Premium Node: ${targetWalletAddress}`);
      } catch (dbErr) {
        console.error("⚠️ Firestore database sync exception error:", dbErr);
      }
    }
  }
  res.json({ received: true });
});
