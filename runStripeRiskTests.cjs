require("dotenv").config();
const http = require("http");

const PORT = process.env.PORT || 3000;

function transmitRiskEvent(eventName, payloadObject) {
  const payload = JSON.stringify(payloadObject);

const options = {
    hostname: "127.0.0.1",
    port: PORT,
    path: "/api/stripe-webhook", // Updated path
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(payload)
    }
  };  

  const req = http.request(options, (res) => {
    console.log(`🛡️ [${eventName}] Risk Gateway Status Pass: ${res.statusCode}`);
  });

  req.on("error", (e) => {
    console.error(`❌ [${eventName}] Transmission Blocked: Is your server running on port ${PORT}? Error: ${e.message}`);
  });

  req.write(payload);
  req.end();
}

// 🚨 RISK TEST 1: CHARGE REFUND DISPATCHED (Revoke Node Capabilities Automatically)
transmitRiskEvent("CHARGE_REFUNDED", {
  id: "evt_risk_simulation_001",
  type: "charge.refunded",
  data: {
    object: {
      id: "ch_live_refund_mock",
      amount: 10000,
      customer: "cus_RCS_RETAIL_CORE",
      refunded: true,
      metadata: { client_id: "60724", wallet_address: "0x9568" }
    }
  }
});

// ⚔️ RISK TEST 2: CHARGEBACK DISPUTE CREATED (Freeze Account Matrix & Notify Admin)
transmitRiskEvent("CHARGE_DISPUTE_CREATED", {
  id: "evt_risk_simulation_002",
  type: "charge.dispute.created",
  data: {
    object: {
      id: "dp_live_dispute_mock",
      amount: 10000,
      charge: "ch_live_malicious_charge",
      reason: "fraudulent",
      status: "needs_response",
      metadata: { client_id: "60724" }
    }
  }
});

// 🚫 RISK TEST 3: PAYMENT INTENT FAILED (Log Card Decline & Exit Cleanly)
transmitRiskEvent("PAYMENT_FAILED", {
  id: "evt_risk_simulation_003",
  type: "payment_intent.payment_failed",
  data: {
    object: {
      id: "pi_live_decline_mock",
      amount: 4900,
      currency: "usd",
      last_payment_error: {
        code: "card_declined",
        message: "Your card has insufficient funds."
      }
    }
  }
});
