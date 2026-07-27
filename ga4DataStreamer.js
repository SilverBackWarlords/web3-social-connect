import fetch from 'node-fetch';
import dotenv from 'dotenv';

dotenv.config();

const MEASUREMENT_ID = process.env.GA4_MEASUREMENT_ID;
const API_SECRET = process.env.GA4_API_SECRET;

/**
 * MASTER STREAMING WORKER: Transmit Live Custom Events and User Traits to GA4
 */
async function streamLiveUserData(clientId, nodeTier, rwaStatus) {
  console.log("████████████████████████████████████████████████████████████");
  console.log("📡 INITIALIZING REAL-TIME GA4 MEASUREMENT STREAM ENGINE...");
  
  if (!MEASUREMENT_ID || !API_SECRET) {
    console.error("❌ CRITICAL METRICS ERROR: GA4 stream credentials missing from your .env file.");
    console.log("████████████████████████████████████████████████████████████");
    return;
  }

  // FIXED TEMPLATE LITERAL: Uses accurate question mark anchors and explicit `${}` formatting variables
  const targetUrl = `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`;

  // Safe redacted network path preview for debugging
  const logSafeUrl = targetUrl.replace(/api_secret=[^&]+/, 'api_secret=***');
  console.log(`🔗 Target REST Network Destination Pathway: ${logSafeUrl}`);

  // Build the strict real-time telemetry payload structure
  const telemetryPayload = {
    client_id: clientId,
    events: [
      {
        name: 'node_tier_upgrade',
        params: {
          engagement_time_msec: '100',
          session_id: Date.now().toString()
        }
      }
    ],
    user_properties: {
      user_property_node_tier: { value: nodeTier },
      user_property_rwa_status: { value: rwaStatus }
    }
  };

  try {
    console.log(`🚀 Streaming metrics data block directly into GA4 cloud servers for Client ID: ${clientId}...`);
    
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(telemetryPayload)
    });

    // Google's measurement server returns a 204 No Content status code upon a successful payload handshake
    if (res.status === 204) {
      console.log("\n👑 GOOGLE MP STREAM HANDSHAKE 100% SUCCESSFUL: LIVE EVENT RECORDED!");
      console.log(`📊 Profile Properties Assigned: ${nodeTier} | ${rwaStatus}\n`);
    } else {
      console.warn(`⚠️ Telemetry packet transmitted with unexpected status response code: ${res.status}`);
    }
  } catch (err) {
    console.error("❌ STREAM ENCOUNTERED EXCEPTION CRASH:", err.message);
  } finally {
    console.log("████████████████████████████████████████████████████████████");
  }
}

// Test fire the stream automatically using your live verified User 1 Client ID
streamLiveUserData("60724", "Detroit Command", "VERIFIED_HOLDER");
