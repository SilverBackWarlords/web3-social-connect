import crypto from 'crypto';
import fetch from 'node-fetch';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Helper function to generate Meta's required appsecret_proof
function getAppSecretProof(accessToken, appSecret) {
  return crypto
    .createHmac('sha256', appSecret)
    .update(accessToken)
    .digest('hex');
}

async function postToFacebook(messageText) {
  const pageId = process.env.FACEBOOK_PAGE_ID; // 101455089493750
  const accessToken = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
  const appSecret = process.env.META_APP_SECRET;

  if (!pageId || !accessToken || !appSecret) {
    console.error("❌ Missing Facebook credentials or App Secret in environment variables.");
    return;
  }

  // Generate the required security proof
  const appsecretProof = getAppSecretProof(accessToken, appSecret);
  console.log(`🔐 Generated appsecret_proof: ${appsecretProof}`);

  try {
    // Append access_token and appsecret_proof directly as URL query parameters to satisfy server-side security
    const url = `https://graph.facebook.com/v19.0/${pageId}/feed?access_token=${encodeURIComponent(accessToken)}&appsecret_proof=${appsecretProof}`;
    
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: messageText
      }),
    });

    const data = await res.json();
    if (data.id) {
      console.log(`✅ Successfully published to Facebook! Post ID: ${data.id}`);
    } else {
      console.error("❌ Facebook API Error Response:", JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error("❌ Facebook request failed:", err.message);
  }
}

// Master execution block to run the test script immediately via node
async function runCampaign() {
  console.log("🚀 Initiating Sovereign Hub automated pipeline test...");
  await postToFacebook("🚀 Sovereign Hub automated pipeline live connection test via Node.js!");
  console.log("✨ Campaign script execution complete.");
}

runCampaign()
  .catch(err => console.error("❌ Script crashed:", err));
