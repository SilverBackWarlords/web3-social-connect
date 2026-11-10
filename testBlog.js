import { google } from 'googleapis';
import dotenv from 'dotenv';

dotenv.config();

// Simple API Key authentication initializes directly without OAuth token files
const blogger = google.blogger({
  version: 'v3',
  auth: process.env.BLOGGER_API_KEY || process.env.GEMINI_API_KEY
});

const blogId = process.env.BLOGGER_BLOG_ID || "5334208007255152285";

async function runDirectPost() {
  console.log("🛰️ INITIALIZING REAL-TIME ASSET EXTRACTION DATA LOOPS...");
  console.log("📡 Streaming fresh dynamic payload to Blogger endpoints...");

  const postPayload = {
    kind: "blogger#post",
    title: `📡 Sovereign Node Broadcast & Telemetry Report — ${new Date().toLocaleDateString()}`,
    content: `
      <div style="background:#090d16; border:1px solid #1e293b; border-radius:12px; padding:28px; color:#e2e8f0;">
        <h2>🟢 NARA 24/7 ACTIVE</h2>
        <p>Decentralized node daemon running continuously on Base Mainnet.</p>
      </div>
    `
  };

  try {
    const res = await blogger.posts.insert({
      blogId: blogId,
      requestBody: postPayload,
      key: process.env.BLOGGER_API_KEY || process.env.GEMINI_API_KEY
    });

    console.log("\n✅ REAL-TIME SIGNAL BROADCAST DEPLOYED LIVE:");
    console.log(`🔗 ${res.data.url}`);
  } catch (err) {
    console.error("❌ Exception during broadcast:", err.message);
  }
}

runDirectPost();
