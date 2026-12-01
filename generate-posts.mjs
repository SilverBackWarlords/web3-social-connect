import fetch from 'node-fetch';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { publishCryptoMatrixToBlog } from './bloggerPublisher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY || process.env.FARCASTER_NEYNAR_API_KEY;
const NEYNAR_SIGNER_UUID = process.env.FARCASTER_SIGNER_UUID || process.env.NEYNAR_SIGNER_UUID;
const APP_URL = "https://web3-social-connect.web.app/";
const SPRINT_BLOG_URL = "https://geminidappcompanion.blogspot.com/2026/11/web3-storefront-ai-assistant-product.html";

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
        `GM Base builders 🌅\n\nGemini DApp Companion is live on Base L2 (${timestamp}). Check out the storefront, test the AI shopping assistant, and claim daily Gold points.\n\nWhat are you shipping on Base today? 👇`,
        `GM Farcaster ⚡\n\nBuilding practical Mini App & storefront utility on Base L2—plus 3–5 day Storefront AI + SEO Sprints for founders ($450 starter).\n\nDetails: ${SPRINT_BLOG_URL}`,
        `Morning check-in from Gemini DApp Companion 🔱\n\nBuilding clean storefront UX, product-aware AI assistants, and Base L2 Mini App utility.\n\nTap below to explore 👇`
      ]);
      blogTitle = `🌅 Morning Base L2 & Storefront Briefing — ${timestamp}`;
      blogBody = `Morning update for Gemini DApp Companion on Base L2. Explore the product-aware shopping assistant, streamlined checkout rails (Google Pay, PayPal Business, and Base L2), and our 3–5 day Storefront AI + SEO Sprint under RCS Distribution and Retail, LLC.`;
      embedTarget = APP_URL;
      targetChannel = "base";
      break;

    case 'midday':
      castMessage = pickRandom([
        `🧩 Midday Cipher Quest is LIVE (${timestamp})!\n\nThink you can crack today's cipher? Solve it inside Gemini DApp Companion to claim +50.00 Gold points.\n\nReply "SOLVED" once you claim yours 👇`,
        `🔐 Daily Cipher Drop on Base!\n\nOpen Gemini DApp Companion, decode today's Midday Cipher, and add +50.00 Gold to your balance.\n\nWho's claiming first today? 👇`,
        `⚡ Midday Challenge (${timestamp}):\n\nStep into Gemini DApp Companion, crack today's cipher puzzle, and claim your Gold points on Base L2.\n\nTap below to play 👇`
      ]);
      blogTitle = `🧩 Midday Cipher Quest Update — ${timestamp}`;
      blogBody = `Midday update for Gemini DApp Companion: players can open the Mini App to solve today's Midday Cipher challenge and claim +50.00 Gold points tied to their connected session.`;
      embedTarget = APP_URL;
      targetChannel = "games";
      break;

    case 'evening':
      castMessage = pickRandom([
        `🌙 Evening Drop at Gemini DApp Companion (${timestamp})\n\nExplore verified merchandise and gear—supporting checkout with Google Pay, PayPal Business, and Base L2.\n\nTap below to browse the storefront 👇`,
        `✨ Building a Base or Farcaster storefront?\n\nI wire up product-aware AI sales assistants, JSON-LD Product schema, and clean card UX in a 3–5 day sprint ($450 starter).\n\nFull breakdown: ${SPRINT_BLOG_URL}`,
        `🛡️ Evening Hub Check-In (${timestamp})\n\nClaimed your daily Gold points yet? Jump into Gemini DApp Companion before the daily reset and check out the latest store items 👇`
      ]);
      blogTitle = `🌙 Evening Store Drop & Commerce Update — ${timestamp}`;
      blogBody = `Evening operations summary for RCS Distribution and Retail, LLC. Storefront merchandise checkouts support Google Pay, PayPal Business, and Base L2.`;
      embedTarget = APP_URL;
      targetChannel = "base";
      break;

    default:
      console.error(`❌ Unknown schedule slot: "${slot}". Use morning, midday, or evening.`);
      process.exit(1);
  }

  console.log(`📡 Transmitting cast to Farcaster (/${targetChannel})...`);
  await postToFarcaster(castMessage, embedTarget, targetChannel);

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
