import fetch from 'node-fetch';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { publishCryptoMatrixToBlog } from './bloggerPublisher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env explicitly from current script directory for reliable cron execution
dotenv.config({ path: path.resolve(__dirname, '.env') });

const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY || process.env.FARCASTER_NEYNAR_API_KEY;
const NEYNAR_SIGNER_UUID = process.env.FARCASTER_SIGNER_UUID || process.env.NEYNAR_SIGNER_UUID;
const APP_URL = "https://web3-social-connect.web.app/";

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

async function postToFarcaster(text, embedUrl = APP_URL, channelId = null) {
  if (!NEYNAR_API_KEY || !NEYNAR_SIGNER_UUID) {
    console.warn("⚠️ Neynar API key or Signer UUID missing in environment. Skipping Farcaster broadcast.");
    return null;
  }

  const payload = {
    signer_uuid: NEYNAR_SIGNER_UUID,
    text,
    embeds: [{ url: embedUrl }],
  };

  if (channelId) {
    payload.channel_id = channelId;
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
      console.log(`✅ Successfully casted to Farcaster${channelId ? ` (/${channelId})` : ''}! Hash: ${data.cast?.hash}`);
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

  const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  let castMessage = "";
  let blogTitle = "";
  let blogBody = "";
  let embedTarget = APP_URL;
  let targetChannel = "base";

  switch (slot) {
    case 'morning':
      castMessage = pickRandom([
        `GM Base builders 🌅\n\nSovereign Hub node fleet is live on Base L2 (${timestamp}). Tap in, sync your session, and stack daily Gold points.\n\nWhat are you building or playing on Base today? 👇`,
        `GM Farcaster ⚡\n\nTrue digital ownership starts with utility you can actually use—earn Gold points through gameplay and explore on-chain rewards on Base L2.\n\nLaunch the Mini App below and drop your current streak 👇`,
        `Morning check-in from Sovereign Hub 🔱\n\nBuilding at the intersection of Base L2 Mini Apps, daily cipher challenges, and real-world commerce.\n\nTap Launch below to claim today's points 👇`
      ]);
      blogTitle = `🌅 Morning Thesis & Sovereign Infrastructure Briefing — ${timestamp}`;
      blogBody = `The node swarm is operating across decentralized Base L2 validation channels. Today's focus centers on sovereign identity management, interactive Mini App gameplay rewards, and seamless commerce under RCS Distribution and Retail, LLC.`;
      embedTarget = APP_URL;
      targetChannel = "base";
      break;

    case 'midday':
      castMessage = pickRandom([
        `🧩 Midday Cipher Quest is LIVE (${timestamp})!\n\nThink you can crack today's security cipher? Solve it inside Sovereign Hub to claim +50.00 Gold points.\n\nReply "SOLVED" once you claim yours 👇`,
        `🔐 Daily Cipher Drop on Base!\n\nOpen Gemini DApp Companion, decode today's Midday Cipher, and add +50.00 Gold to your balance.\n\nWho's claiming first today? 👇`,
        `⚡ Midday Challenge (${timestamp}):\n\nStep into Sovereign Hub, crack the cipher puzzle, and level up your fleet standing on Base L2.\n\nTap Launch Sovereign Hub below to play 👇`
      ]);
      blogTitle = `🧩 Midday Cipher & Node Puzzle Challenge — ${timestamp}`;
      blogBody = `Midday validation cycle initiated. Players can launch the Gemini DApp Companion Mini App to solve today's Midday Cipher challenge and claim +50.00 Gold points tied directly to their Farcaster FID or wallet.`;
      embedTarget = APP_URL;
      targetChannel = "games";
      break;

    case 'evening':
      castMessage = pickRandom([
        `🌙 Evening Drop at Sovereign Hub (${timestamp})\n\nExplore verified merchandise and sovereign gear—now supporting instant checkout with Google Pay, PayPal Business, and Base L2.\n\nTap below to browse the storefront 👇`,
        `✨ Sovereign Commerce meets Base L2\n\nWhether you're stacking Gold points in-app or checking out with Google Pay & PayPal Business, everything runs in one unified Mini App.\n\nTake a look inside 👇`,
        `🛡️ Nightly Fleet Sync (${timestamp})\n\nClaimed your daily Gold points yet? Jump into Sovereign Hub before the daily reset and check out the latest store additions 👇`
      ]);
      blogTitle = `🌙 Evening Store Drop & Commerce Update — ${timestamp}`;
      blogBody = `Evening operations summary for RCS Distribution and Retail, LLC. Retail merchandise checkouts are fully synchronized with Google Pay, PayPal Business, and Base L2 execution rails.`;
      embedTarget = APP_URL;
      targetChannel = "base";
      break;

    default:
      console.error(`❌ Unknown schedule slot: "${slot}". Use morning, midday, or evening.`);
      process.exit(1);
  }

  // 1. Broadcast to Farcaster with verified Mini App embed + channel targeting
  console.log(`📡 Transmitting cast to Farcaster (/${targetChannel})...`);
  await postToFarcaster(castMessage, embedTarget, targetChannel);

  // 2. Publish companion post to Blogger (non-blocking if OAuth token needs refresh)
  console.log("📝 Publishing synchronized briefing to Blogger matrix...");
  try {
    await publishCryptoMatrixToBlog({
      title: blogTitle,
      bodyText: blogBody
    });
  } catch (blogErr) {
    console.warn(`⚠️ Blogger sync skipped (${blogErr.message || 'OAuth refresh needed'}).`);
  }

  console.log(`✨ Campaign pipeline execution complete for [${slot.toUpperCase()}].`);
}

runCampaign().catch(err => console.error("❌ Script crashed:", err));
