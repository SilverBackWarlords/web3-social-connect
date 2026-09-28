import dotenv from 'dotenv';
dotenv.config();

const MEASUREMENT_ID = process.env.GA_TRACKING_ID;
const API_SECRET = process.env.GOOGLE_MEASUREMENT_API_KEY;

async function sendEvent(eventName, eventParams = {}) {
  if (!MEASUREMENT_ID || !API_SECRET) {
    console.error("❌ Error: GA_TRACKING_ID or GOOGLE_MEASUREMENT_API_KEY is missing from environment variables.");
    return;
  }

  // Use the debug endpoint first to validate, or switch to /mp/collect for production
  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${API_SECRET}`;

  const payload = {
    client_id: "rcs_server_daemongrid",
    events: [
      {
        name: eventName,
        params: {
          merchant_center_id: process.env.MERCHANT_CENTER_ID || "5829560910",
          ...eventParams
        }
      }
    ]
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" }
    });

    if (response.status === 204 || response.ok) {
      console.log(`✅ GA Measurement Event [${eventName}] transmitted successfully!`);
    } else {
      console.warn(`⚠️ GA Transmission returned status code: ${response.status}`);
    }
  } catch (error) {
    console.error("❌ Failed to transmit GA Measurement Protocol event:", error.message);
  }
}

// Execute if run directly from terminal
if (process.argv[2]) {
  const eventName = process.argv[2];
  sendEvent(eventName, { source: "linux_cron_daemon" });
}

export { sendEvent };
