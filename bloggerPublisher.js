import fs from 'fs';
import dotenv from 'dotenv';
import { google } from 'googleapis';

dotenv.config();

export async function publishCryptoMatrixToBlog(matrixData) {
  const blogId = process.env.BLOGGER_BLOG_ID || "5334208007255152285";
  const clientId = process.env.BLOGGER_CLIENT_ID;
  const clientSecret = process.env.BLOGGER_CLIENT_SECRET;
  const tokenPath = './blogger_token.json';

  if (!blogId || !clientId || !clientSecret) {
    console.error("❌ CONFIGURATION FAULT: Variables missing from env.");
    return;
  }

  try {
    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost:8080/');
    oAuth2Client.setCredentials(JSON.parse(fs.readFileSync(tokenPath, 'utf8')));
    await oAuth2Client.getAccessToken();
    
    const blogger = google.blogger({ version: 'v3', auth: oAuth2Client });
    const timestamp = new Date().toLocaleDateString();

    const postPayload = {
      kind: "blogger#post",
      title: matrixData.title || `🔱 RCS Enterprise Node System Report - ${timestamp}`,
      content: `
        <div style="font-family:'Share Tech Mono', monospace; line-height:1.7; color:#111111 !important; font-weight:bold;">
          <p style="color:#00c0ff !important; font-size:1.15rem; margin-top:0; font-weight:900; letter-spacing:1px;">🛰️ SYSTEM STATUS: PROD_ACTIVE</p>
          <p style="color:#222222 !important; font-size:1rem; font-weight:700;">${matrixData.bodyText}</p>
          <br/>
          
          <h4 style="color:#b58a15 !important; margin:20px 0 10px 0; font-weight:900; letter-spacing:1px; text-transform:uppercase; font-size:1.1rem;">📦 REAL-TIME ECOSYSTEM PRICING METRICS</h4>
          <ul style="list-style:none; padding-left:0; color:#222222 !important; font-size:1rem;">
            <li style="margin-bottom:10px;">🥇 <strong>Gold Reserve Index:</strong> ${matrixData.goldPrice}</li>
            <li style="margin-bottom:10px;">🥈 <strong>Physical Silver Rate:</strong> ${matrixData.silverPrice}</li>
            <li style="margin-bottom:10px;">₿ <strong>Bitcoin Ledger Value:</strong> ${matrixData.btcPrice}</li>
            <li style="margin-bottom:10px;">💎 <strong>Ethereum Gas Token:</strong> ${matrixData.ethPrice}</li>
            <li style="margin-bottom:10px;">☀️ <strong>Solana Core Concurrency:</strong> ${matrixData.solPrice}</li>
          </ul>
          <br/>
        </div>
        <div style="border-top:1px dashed #b58a15; margin-top:25px; padding-top:15px; font-family:'Share Tech Mono', monospace;">
          <p style="font-size:0.85rem; color:#555555 !important; margin-bottom:12px; font-weight:bold;">Verified Communication Signals:</p>
          <a href="https://farcaster.xyz/geminidapp" style="display:inline-block; border:2px solid #00c0ff; padding:10px 20px; color:#00c0ff !important; text-transform:uppercase; font-weight:bold; border-radius:4px; text-decoration:none; font-size:0.8rem; margin-right:10px; margin-bottom:10px;" target="_blank">🌐 Farcaster Profile</a>
          <a href="https://mstdn.social/@geminidapp" style="display:inline-block; border:2px solid #6366f1; padding:10px 20px; color:#6366f1 !important; text-transform:uppercase; font-weight:bold; border-radius:4px; text-decoration:none; font-size:0.8rem; margin-right:10px; margin-bottom:10px;" target="_blank">💬 Mastodon Feed</a>
          <a href="https://web3-social-connect.web.app" style="display:inline-block; border:2px solid #b58a15; padding:10px 20px; color:#b58a15 !important; text-transform:uppercase; font-weight:bold; border-radius:4px; text-decoration:none; font-size:0.8rem;" target="_blank">👑 Official Web App</a>
        </div>
      `
    };

    console.log("📡 Transmitting verified system briefing straight to network timeline...");
    const res = await blogger.posts.insert({ blogId, requestBody: postPayload, isDraft: false });
    console.log(`\n✅ REAL-TIME SIGNAL BROADCAST DEPLOYED LIVE:\n🔗 ${res.data.url}`);

  } catch (error) {
    console.error("\n❌ CRITICAL API EXCEPTION:", error.message);
  }
}

// FIXED ENTRY HORIZON: Positioned safely at the floor of the file outside the main processing loops
if (process.argv[2]) {
  const smartphoneRawInput = process.argv[2];
  
  const mockPayload = {
    title: `📡 Live Phone Command Broadcast - ${new Date().toLocaleDateString()}`,
    bodyText: smartphoneRawInput,
    goldPrice: "REALTIME_PAXG_INDEX",
    silverPrice: "MARKET_SYNCED",
    btcPrice: "LEDGER_LOCKED",
    ethPrice: "GAS_TOKEN_ACTIVE",
    solPrice: "CONCURRENCY_ONLINE"
  };
  
  publishCryptoMatrixToBlog(mockPayload).catch(err => {
    console.error("❌ Pipeline Bridge execution exception:", err.message);
  });
}
