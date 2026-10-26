import { NeynarAPIClient } from "@neynar/nodejs-sdk";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const signerUuid = process.env.FARCASTER_SIGNER_UUID || "6304b69c-6364-46c8-840c-e846f7b21b21";

const client = new NeynarAPIClient({ apiKey });

const messages = [
  "⚡ Certified Physical Gold Bullion ($75/g) now live on Base L2! Tap daily to earn rewards: https://web3-social-connect.web.app",
  "🏆 Claim your daily Base L2 Gold rewards! Certified Physical Gold Bullion ($75/g) backing: https://web3-social-connect.web.app",
  "🟡 Daily reward pool active! Tap to earn Physical Gold Bullion tokens on Base: https://web3-social-connect.web.app"
];

async function publishDailyCast() {
  try {
    const text = messages[Math.floor(Math.random() * messages.length)];
    const response = await client.publishCast({
      signerUuid,
      text
    });
    console.log(`[${new Date().toISOString()}] ✅ Daily Cast Published! Hash: ${response.cast.hash}`);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] ❌ Failed to publish daily cast:`, error.message || error);
  }
}

publishDailyCast();
