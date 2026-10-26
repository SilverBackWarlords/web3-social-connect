import dotenv from 'dotenv';
import fetch from 'node-fetch';
import fs from 'fs';

dotenv.config();

const BLOG_ID = process.env.BLOGGER_BLOG_ID || "4524269556531385862";

// Helper function to read access token from local blogger_token.json
function getStoredToken() {
  if (fs.existsSync('./blogger_token.json')) {
    const tokenData = JSON.parse(fs.readFileSync('./blogger_token.json', 'utf8'));
    return tokenData.access_token;
  }
  throw new Error("blogger_token.json not found on disk. Run node oauth_blogger_handshake.js first.");
}

// 1. PRODUCT SPOTLIGHT POST
const productSpotlightPost = {
  kind: "blogger#post",
  title: "⚡ Pure Certified Physical Gold Bullion ($75/Gram) – Instant Direct Pay",
  content: `
    <h2>Secure Physical Gold Bullion directly on the Sovereign Web Store</h2>
    <p>Looking to own physical assets with digital convenience? RCS Distribution is offering certified <strong>1-gram physical gold bullion bars for $75.00 USD</strong>.</p>
    
    <div style="background:#111; padding:15px; border-radius:8px; color:#ffd700; border:1px solid #ffd700;">
      <h3>🌟 Key Benefits:</h3>
      <ul>
        <li><strong>Price:</strong> $75.00 / gram</li>
        <li><strong>Verification:</strong> Backed by official NARA supply chain verification standards.</li>
        <li><strong>Instant Checkout:</strong> Settled instantly via HTTP 402 direct payment protocol.</li>
        <li><strong>Bonus:</strong> Earn 250 Free Mining Hash Points on every purchase!</li>
      </ul>
    </div>

    <p style="margin-top:20px;">
      <a href="https://web3-social-connect.web.app" style="background:#00f0ff; color:#000; padding:12px 24px; font-weight:bold; text-decoration:none; border-radius:5px; display:inline-block;">🛒 Launch App & Buy Gold Now</a>
    </p>

    <p><em>#gold #bitcoin #preciousmetals #shopping #crypto #directpay #rcsdistribution #sovereign</em></p>
  `,
  labels: ["gold", "bitcoin", "shopping", "precious metals", "direct pay"]
};

// 2. KNOWLEDGE BASE POST
const knowledgeBasePost = {
  kind: "blogger#post",
  title: "📚 Knowledge Base: How NARA Supply Chain & 402 Direct Pay Protect Gold Buyers",
  content: `
    <h2>Understanding Sovereign Retail & Supply Chain Authenticity</h2>
    <p>When buying precious metals online, authenticity and settlement speed are the two most critical factors. Here is how our portal ensures 100% transparency:</p>

    <h3>1. What is NARA Supply Chain Verification?</h3>
    <p>NARA standards guarantee that every batch of physical gold bullion is tracked from refinery to vault to final delivery, ensuring certified purity and legal chain-of-custody.</p>

    <h3>2. What is HTTP 402 Direct Payment?</h3>
    <p>Standard web shopping requires middleman credit card processors that charge heavy fees and delay shipping. The HTTP 402 protocol enables peer-to-peer digital cash settlement, verifying your payment in seconds so your order ships faster.</p>

    <div style="background:#0f172a; padding:15px; border-left:4px solid #00f0ff; margin:15px 0;">
      <p><strong>Did You Know?</strong> You don't need to know complex blockchain terminology to use this portal. Connecting takes one tap!</p>
    </div>

    <p><a href="https://web3-social-connect.web.app" style="color:#00f0ff; font-weight:bold;">👉 Visit the RCS Knowledge Portal & App</a></p>

    <p><em>#education #knowledgebase #gold #fintech #security #supplychain #nara #web3</em></p>
  `,
  labels: ["knowledge base", "education", "gold", "supply chain", "fintech"]
};

// 3. INTERACTIVE REWARDS & TAP-TO-EARN POST
const interactiveRewardsPost = {
  kind: "blogger#post",
  title: "⛏️ How to Earn Free Loyalty Points & Store Discounts Daily (Tap-to-Earn Guide)",
  content: `
    <h2>Turn Your Daily Visits into Gold Discounts & Free Hash Points!</h2>
    <p>We are excited to introduce the <strong>Sovereign Mining Node Card</strong>—a free daily tap-to-earn loyalty system right inside our app!</p>

    <h3>How It Works in 3 Simple Steps:</h3>
    <ol>
      <li>Open <a href="https://web3-social-connect.web.app">web3-social-connect.web.app</a> on your phone or desktop.</li>
      <li>Tap the <strong>Sovereign Mining Node Card</strong> once per day.</li>
      <li>Collect daily Hash Points to unlock discounts on physical gold bullion and platform rewards!</li>
    </ol>

    <div style="background:#1e293b; padding:15px; text-align:center; border-radius:8px; border:1px solid #38bdf8;">
      <h3 style="color:#38bdf8; margin-top:0;">⚡ Start Your Daily Streak Today!</h3>
      <p>No downloads or app store installation required. Simply tap and hold your position!</p>
      <a href="https://web3-social-connect.web.app" style="background:#38bdf8; color:#0f172a; padding:10px 20px; font-weight:bold; text-decoration:none; border-radius:5px; display:inline-block;">Tap Here to Claim Today's Rewards</a>
    </div>

    <p style="margin-top:20px;"><em>#rewards #taptoearn #freepoints #discounts #gold #bitcoin #dailyrewards #gaming</em></p>
  `,
  labels: ["rewards", "tap to earn", "free points", "discounts", "daily rewards"]
};

const posts = [productSpotlightPost, knowledgeBasePost, interactiveRewardsPost];

async function publishAllPosts() {
  try {
    const token = getStoredToken();
    console.log(`🚀 Using stored OAuth token from blogger_token.json. Broadcasting to Blog ID: ${BLOG_ID}...\n`);

    for (const post of posts) {
      const url = `https://www.googleapis.com/blogger/v3/blogs/${BLOG_ID}/posts/`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(post)
      });

      const data = await response.json();
      if (data.id) {
        console.log(`✅ Successfully published: "${post.title}"`);
        console.log(`🔗 Live URL: ${data.url}\n`);
      } else {
        console.error(`⚠️ Error publishing "${post.title}":`, data);
      }
    }
  } catch (err) {
    console.error("❌ Broadcast failed:", err.message);
  }
}

publishAllPosts();
