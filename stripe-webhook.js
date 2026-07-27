require("dotenv").config();
const express = require("express");
const admin = require("firebase-admin");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const fetch = require("node-fetch"); // Ingest fetch for real-time GA4 communication

// 🦍 Initialize Institutional Firebase Admin Engine
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.applicationDefault()
  });
}
const db = admin.firestore();

const app = express();
const PORT = process.env.PORT || 8080; // Retains your exact custom Port 8080 routing channel

// Ingest GA4 Environment Registries from your secure .env vault
const MEASUREMENT_ID = process.env.GA4_MEASUREMENT_ID;
const API_SECRET = process.env.GA4_API_SECRET;

console.log("🚀 Initializing Sovereign Revenue Gateway Core...");

/**
 * BACKGROUND WORKER NODE: Streams conversion telemetry straight into GA4 cloud servers
 */
async function streamConversionToGA4(clientId, nodeTier, rwaStatus) {
  if (!MEASUREMENT_ID || !API_SECRET) {
    console.warn("⚠️ TELEMETRY HOLD: GA4 stream credentials missing from your .env file layer.");
    return;
  }

  const targetUrl = `https://google-analytics.com{MEASUREMENT_ID}&api_secret=${API_SECRET}`;
  
  const telemetryPayload = {
    client_id: clientId || 'anonymous_checkout_device',
    events: [{
      name: 'node_tier_upgrade',
      params: {
        engagement_time_msec: '100',
        session_id: Date.now().toString()
      }
    }],
    user_properties: {
      user_property_node_tier: { value: nodeTier },
      user_property_rwa_status: { value: rwaStatus }
    }
  };

  try {
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(telemetryPayload)
    });
    if (res.status === 204) {
      console.log(`   └─ 👑 GA4 TELEMETRY STREAM LOCKED: Profile updated to ${nodeTier}!`);
    }
  } catch (err) {
    console.error("❌ GA4 stream transmission exception:", err.message);
  }
}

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
    const amountFloat = parseFloat(amountPaidUSD);
    const clientWallet = session.metadata?.walletAddress || "0x0000000000000000000000000000000000000000";
    const transactionId = session.id;

    console.log(`\n💰 Payment Clearance Verified: $${amountPaidUSD} USD from node ${clientWallet}`);

    try {
      // 1. Audit and write the payment record directly to your hardened Firestore collection logs
      await db.collection("activity_logs").add({
        type: "STRIPE_REVENUE_INFLOW",
        amountUSD: amountFloat,
        wallet: clientWallet,
        txId: transactionId,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });
      console.log("📝 Payment ledger audit entry successfully logged to Cloud Firestore.");

      // 2. Identify User Rank Criteria and RWA Flag States based on intake dollar metrics
      let assignedTier = 'Unassigned Tier';
      let assignedRwa = 'UNVERIFIED';

      if (amountFloat === 25) {
        assignedTier = 'Sentinel Initialization';
        assignedRwa = 'PENDING_REGISTRY';
      } else if (amountFloat === 49) {
        assignedTier = 'Sovereign Digital Blueprint';
        assignedRwa = 'GRANTED_ACCESS';
      } else if (amountFloat === 100) {
        assignedTier = 'Detroit Fleet Command';
        assignedRwa = 'VERIFIED_HOLDER';
      }

      // Extract client_id passed from your Google Analytics front page tag setup
      const analyticsClientId = session.metadata?.client_id || '60724';

      // 3. Trigger your live, real-time background telemetry stream pass to Google Analytics
      console.log(`📡 Triggering background telemetry broker stream...`);
      await streamConversionToGA4(analyticsClientId, assignedTier, assignedRwa);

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
