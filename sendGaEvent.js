import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const MEASUREMENT_ID =
  process.env.GA_TRACKING_ID ||
  process.env.GA_MEASUREMENT_ID ||
  process.env.GA4_MEASUREMENT_ID ||
  process.env.VITE_GA_TRACKING_ID;

const API_SECRET =
  process.env.GOOGLE_MEASUREMENT_API_KEY ||
  process.env.GA4_API_SECRET ||
  process.env.GA_API_SECRET;

async function sendEvent(eventName, eventParams = {}) {
  if (!MEASUREMENT_ID || !API_SECRET) {
    console.warn(
      `⚠️ GA4 skipped (MEASUREMENT_ID=${MEASUREMENT_ID ? 'set' : 'missing'}, API_SECRET=${API_SECRET ? 'set' : 'missing'}).`
    );
    return;
  }

  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(MEASUREMENT_ID)}&api_secret=${encodeURIComponent(API_SECRET)}`;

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

if (process.argv[2]) {
  const eventName = process.argv[2];
  sendEvent(eventName, { source: "linux_cron_daemon" });
}

export { sendEvent };
