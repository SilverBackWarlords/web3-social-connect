import { NeynarAPIClient } from "@neynar/nodejs-sdk";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY;
const signerUuid = process.env.FARCASTER_SIGNER_UUID;

if (!apiKey || !signerUuid) {
  console.error(
    `[${new Date().toISOString()}] ❌ Missing NEYNAR_API_KEY or FARCASTER_SIGNER_UUID in environment variables.`
  );
  process.exit(1);
}

const client = new NeynarAPIClient({ apiKey });

const messages = [
  "🎮 Dive into the Gemini DApp Companion on Base L2! Explore interactive simulations, play, and stack Gold points through active daily participation.",
  "✨ Earn as you play! Tap into the decentralized network, complete daily app challenges, and watch your Gold points grow. Built for sovereign players.",
  "⚡ Sovereign utility meets immersive gameplay. Engage with the app, earn your points, and discover how our smart contract powers a decentralized ecosystem.",
  "🏆 Play, engage, and earn. Step into the Gemini DApp Companion on Base, stack your Gold points, and explore true digital sovereignty."
];

async function publishDailyCast() {
  const text = messages[Math.floor(Math.random() * messages.length)];

  try {
    const response = await client.publishCast({
      signerUuid,
      text
    });
    const hash = response?.cast?.hash || response?.hash || "unknown";
    console.log(`[${new Date().toISOString()}] ✅ Daily Cast Published! Hash: ${hash}`);
  } catch (error) {
    console.error(
      `[${new Date().toISOString()}] ❌ Failed to publish daily cast:`,
      error?.message || error
    );
    process.exit(1);
  }
}

publishDailyCast();
