require("dotenv").config();
const http = require("http");

function transmitTestEvent(eventName, payloadObject) {
  const payload = JSON.stringify(payloadObject);
  
  const options = {
    hostname: "127.0.0.1",
    port: 3000,
    path: "/api/stripe-webhook",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(payload)
    }
  };

  const req = http.request(options, (res) => {
    console.log(`📡 [${eventName}] Gateway Transmission Status Pass: ${res.statusCode}`);
  });

  req.on("error", (e) => {
    console.error(`❌ [${eventName}] Transmission Blocked: Is your server running in Tab 1? Error: ${e.message}`);
  });

  req.write(payload);
  req.end();
}

// 🛒 TEST PAYLOAD 1: COMMAND TIER CHECKOUT COMPLETION
transmitTestEvent("CHECKOUT_COMPLETED", {
  id: "evt_live_simulation_001",
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_live_command_tier_mock",
      amount_total: 10000,
      currency: "usd",
      payment_status: "paid",
      metadata: { client_id: "60724", wallet_address: "0x9568" }
    }
  }
});

// 📡 TEST PAYLOAD 2: REAL-TIME SUBSCRIPTION LATTICE METRICS UPDATE
transmitTestEvent("SUBSCRIPTION_UPDATED", {
  id: "evt_live_simulation_002",
  type: "customer.subscription.updated",
  data: {
    object: {
      id: "sub_live_lattice_mock",
      customer: "cus_WALTER_RWA_CORE",
      status: "active",
      plan: { id: "price_command_tier_100" }
    }
  }
});
