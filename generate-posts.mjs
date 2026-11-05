import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { broadcastMiddayPuzzleNotification } from './send-puzzle-notifications.mjs';

dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';
const PORT = process.env.PORT || 3000;
const MCP_API_KEY = process.env.MCP_API_KEY;

/**
 * Exponential backoff retry handler for Gemini API calls to gracefully resolve 503 capacity spikes
 */
async function generateWithRetry(modelName, contents, config, maxRetries = 3, initialDelayMs = 2000) {
  let delay = initialDelayMs;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent({
        model: modelName,
        contents,
        config
      });
    } catch (err) {
      const is503 = err?.status === 503 || err?.error?.code === 503 || String(err?.message).includes('503');
      if (is503 && attempt < maxRetries) {
        console.warn(`⚠️ [marketing-engine] Model busy (503). Retrying in ${delay / 1000}s... (Attempt ${attempt}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff: 2s -> 4s -> 8s
      } else {
        throw err;
      }
    }
  }
}

/**
 * Sends a cast through your local server's Farcaster bridge route
 */
async function broadcastCast({ text, embedUrl }) {
  if (!MCP_API_KEY) {
    throw new Error('MCP_API_KEY is missing from environment variables.');
  }

  const response = await fetch(`http://127.0.0.1:${PORT}/api/farcaster/cast`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MCP_API_KEY}`
    },
    body: JSON.stringify({ text, embedUrl }),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cast broadcast failed [${response.status}]: ${errText}`);
  }

  return response.json();
}

/**
 * Generates the 3 daily posts using Gemini with retry handling and enforced JSON output
 */
export async function generateDailyCampaign() {
  const prompt = `
You are the Lead Growth Engine for "Gemini DApp Companion" and "Sovereign Corridor 3D" on Base L2.

Generate 3 high-converting Farcaster casts to drive app engagement, game playthroughs, and purchases of store tiers (Sentinel, Blueprint, Fleet Node, Sovereign Gold).

Format your entire output exclusively as valid JSON without markdown wrapping:
{
  "morning": {
    "text": "Morning thesis cast text under 260 chars on Web3 autonomy/Base L2.",
    "embedUrl": "${FRONTEND_URL}"
  },
  "midday": {
    "text": "Midday riddle cast text under 260 chars. Ask users to solve the daily puzzle in app for bonus Gold.",
    "embedUrl": "${FRONTEND_URL}/game"
  },
  "evening": {
    "text": "Evening store tier drop cast text under 260 chars highlighting Sovereign Gold/Passes.",
    "embedUrl": "${FRONTEND_URL}"
  }
}
`;

  const config = {
    responseMimeType: "application/json"
  };

  const response = await generateWithRetry('gemini-2.5-flash', prompt, config);
  const cleanedText = response.text.replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(cleanedText);
}

/**
 * Main execution loop: Generates and posts the campaign
 */
async function runCampaign(slot = 'all') {
  console.log(`[marketing-engine] Starting campaign generation (slot: ${slot})...`);
  try {
    const campaign = await generateDailyCampaign();

    if (slot === 'morning' || slot === 'all') {
      console.log('📡 Broadcasting Morning Cast...');
      await broadcastCast(campaign.morning);
      console.log('✅ Morning cast sent.');
    }

    if (slot === 'midday' || slot === 'all') {
      console.log('📡 Broadcasting Midday Puzzle Cast...');
      await broadcastCast(campaign.midday);
      console.log('✅ Midday cast sent.');

      console.log('🔔 Triggering Farcaster Push Notifications to registered players...');
      await broadcastMiddayPuzzleNotification().catch(err => 
        console.error('Notification dispatch warning:', err.message)
      );
    }

    if (slot === 'evening' || slot === 'all') {
      console.log('📡 Broadcasting Evening Store Cast...');
      await broadcastCast(campaign.evening);
      console.log('✅ Evening cast sent.');
    }

    console.log('🎉 Marketing campaign broadcast complete!');
  } catch (err) {
    console.error('[marketing-engine] Campaign error:', err.message);
  }
}

// Execute from terminal: accepts an optional slot argument ('morning', 'midday', 'evening', or default 'all')
if (import.meta.url === `file://${process.argv[1]}`) {
  const targetSlot = process.argv[2] || 'all';
  runCampaign(targetSlot);
}
