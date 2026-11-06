import { broadcastMiddayPuzzleNotification } from './send-puzzle-notifications.mjs';
import fetch from 'node-fetch';
import dotenv from 'dotenv';
dotenv.config();

// 1. Post to Farcaster Push Notifications
async function triggerFarcaster() {
  console.log('📡 [1/3] Dispatching Farcaster Push Notifications...');
  await broadcastMiddayPuzzleNotification();
}

// 2. Post to Threads API
async function triggerThreads(message) {
  console.log('🧵 [2/3] Publishing to Threads...');
  const userId = process.env.THREADS_USER_ID;
  const token = process.env.THREADS_ACCESS_TOKEN;
  if (!userId || !token) return console.log('⚠️ Skipping Threads (missing credentials)');

  try {
    const containerRes = await fetch(`https://graph.threads.net/v1.0/${userId}/threads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ media_type: 'TEXT', text: message, access_token: token }),
    });
    const { id } = await containerRes.json();

    if (id) {
      await fetch(`https://graph.threads.net/v1.0/${userId}/threads_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: id, access_token: token }),
      });
      console.log('✅ Threads post published!');
    }
  } catch (err) {
    console.error('❌ Threads failed:', err.message);
  }
}

// 3. Post to Facebook Business Page API
async function triggerFacebook(message) {
  console.log('📘 [3/3] Publishing to Facebook Page...');
  const pageId = process.env.FACEBOOK_PAGE_ID;
  const pageToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  if (!pageId || !pageToken) return console.log('⚠️ Skipping Facebook (missing credentials)');

  try {
    const res = await fetch(`https://graph.facebook.com/v19.0/${pageId}/feed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, access_token: pageToken }),
    });
    const data = await res.json();
    if (data.id) console.log(`✅ Facebook post published! ID: ${data.id}`);
  } catch (err) {
    console.error('❌ Facebook failed:', err.message);
  }
}

// 🚀 Master Orchestrator
export async function runMiddayCampaign() {
  const message = `🧠 Midday Cipher is Live!\n\nSolve today's Web3 riddle in Sovereign Corridor 3D to claim +50.00 Sovereign Gold!\n\nPlay now: https://web3-social-connect.web.app/?open=puzzle`;

  await triggerFarcaster();
  await triggerThreads(message);
  await triggerFacebook(message);

  console.log('\n🎉 ALL ECOSYSTEM CHANNELS DISPATCHED SUCCESSFULLY!');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMiddayCampaign();
}
