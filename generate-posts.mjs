import fetch from 'node-fetch';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { publishCryptoMatrixToBlog } from './bloggerPublisher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env explicitly from current script directory for reliable cron execution
dotenv.config({ path: path.resolve(__dirname, '.env') });

const NEYNAR_API_KEY = process.env.FARCASTER_NEYNAR_API_KEY || process.env.NEYNAR_API_KEY;
const NEYNAR_SIGNER_UUID = process.env.NEYNAR_SIGNER_UUID;

async function postToFarcaster(text, embedUrl = null) {
  if (!NEYNAR_API_KEY || !NEYNAR_SIGNER_UUID) {
    console.warn("⚠️ Neynar API key or Signer UUID missing in environment. Skipping Farcaster broadcast.");
    return null;
  }

  const payload = {
    signer_uuid: NEYNAR_SIGNER_UUID,
    text: text,
  };

  if (embedUrl) {
    payload.embeds = [{ url: embedUrl }];
  }

  try {
    const response = await fetch("https://api.neynar.com/v2/farcaster/cast", {
      method: "POST",
      headers: {
        "accept": "application/json",
        "api_key": NEYNAR_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (response.ok) {
      console.log(`✅ Successfully casted to Farcaster! Hash: ${data.cast?.hash}`);
      return data.cast?.hash;
    } else {
      console.error("❌ Farcaster API Error:", JSON.stringify(data));
      return null;
    }
  } catch (err) {
    console.error("❌ Network exception during Farcaster cast:", err.message);
    return null;
  }
}

async function runCampaign() {
  const slot = (process.argv[2] || 'midday').toLowerCase();
  console.log(`🚀 Initiating Sovereign Hub automated pipeline for slot: [${slot.toUpperCase()}]...`);

  let castMessage = "";
  let blogTitle = "";
  let blogBody = "";
  let embedTarget = "https://web3-social-connect.web.app/";

  const timestamp = new Date().toLocaleDateString();

  switch (slot) {
    case 'morning':
      castMessage = `🌅 RCS Sovereign Morning Thesis & Node Telemetry (${timestamp})\n\nInfrastructure active on Base L2. Reviewing digital gold bullion standards and NARA supply chain verification matrices.\n\nExplore Hub:`;
      blogTitle = `🌅 Morning Thesis & Sovereign Infrastructure Briefing — ${timestamp}`;
      blogBody = `The node swarm is operating at peak efficiency across decentralized Base L2 validation channels. Today's focus centers on sovereign identity management, secure micro-payments via x402 gateways, and physical bullion asset backing under RCS Distribution and Retail, LLC (Inkster, MI).`;
      embedTarget = "https://web3-social-connect.web.app/";
      break;

    case 'midday':
      castMessage = `🧩 Midday Sovereign Cipher & Puzzle Challenge (${timestamp})\n\nTest your security telemetry and unlock gold utility rewards in the Sovereign Hub app!`;
      blogTitle = `🧩 Midday Cipher & Node Puzzle Challenge — ${timestamp}`;
      blogBody = `Midday validation cycle initiated. Participants can interact with the Midday Cipher module on the Sovereign Hub dashboard to test encryption parameters, solve telemetry challenges, and earn verified digital gold utility balances.`;
      embedTarget = "https://web3-social-connect.web.app/?open=puzzle";
      break;

    case 'evening':
      castMessage = `🌙 Evening Store Drop & Gold Bullion Telemetry (${timestamp})\n\nSecure certified physical 1g gold bars and verified apparel through our isolated retail channels.`;
      blogTitle = `🌙 Evening Store Drop & Bullion Telemetry — ${timestamp}`;
      blogBody = `Evening operations summary for RCS Distribution and Retail, LLC. Standard retail merchandise checkouts and 1g certified gold bullion acquisitions are fully synchronized with our live Stripe and Base L2 execution rails.`;
      embedTarget = "https://web3-social-connect.web.app/";
      break;

    default:
      console.error(`❌ Unknown schedule slot: "${slot}". Use morning, midday, or evening.`);
      process.exit(1);
  }

  // 1. Broadcast to Farcaster with rich embed link
  console.log("📡 Transmitting cast to Farcaster network...");
  await postToFarcaster(castMessage, embedTarget);

  // 2. Publish companion post to Blogger
  console.log("📝 Publishing synchronized briefing to Blogger matrix...");
  await publishCryptoMatrixToBlog({
    title: blogTitle,
    bodyText: blogBody
  });

  console.log(`✨ Campaign pipeline execution complete for [${slot.toUpperCase()}].`);
}

runCampaign().catch(err => console.error("❌ Script crashed:", err));
