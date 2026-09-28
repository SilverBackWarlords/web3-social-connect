import fs from 'fs';
import dotenv from 'dotenv';
import { google } from 'googleapis';
import { sendEvent } from './sendGaEvent.js';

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
    const timestamp = new Date().toLocaleString();

    const postPayload = {
      kind: "blogger#post",
      title: matrixData.title || `🔱 RCS Sovereign Infrastructure & NARA Telemetry Report — ${new Date().toLocaleDateString()}`,
      content: `
        <div style="background:#090d16; border:1px solid #1e293b; border-radius:12px; padding:28px; font-family:'Inter', system-ui, -apple-system, sans-serif; color:#e2e8f0 !important; max-width:720px; margin:0 auto; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
          
          <!-- Header Banner -->
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155; padding-bottom:16px; margin-bottom:24px;">
            <div>
              <span style="background:rgba(0, 192, 255, 0.15); color:#00c0ff !important; font-size:0.75rem; font-weight:800; padding:6px 12px; border-radius:20px; text-transform:uppercase; letter-spacing:1.5px; border:1px solid rgba(0, 192, 255, 0.3);">🟢 NARA 24/7 ACTIVE</span>
            </div>
            <div style="font-size:0.8rem; color:#94a3b8 !important; font-family:monospace;">
              TIMESTAMP: ${timestamp}
            </div>
          </div>

          <!-- Executive Body Briefing -->
          <div style="margin-bottom:28px;">
            <p style="font-size:1.05rem; line-height:1.7; color:#f8fafc !important; font-weight:400; margin:0;">
              ${matrixData.bodyText}
            </p>
          </div>

          <!-- System Runtime Status Grid -->
          <div style="background:#0f172a; border-left:4px solid #00c0ff; border-radius:0 8px 8px 0; padding:16px 20px; margin-bottom:28px;">
            <p style="margin:0 0 8px 0; font-size:0.85rem; font-weight:700; color:#38bdf8 !important; text-transform:uppercase; letter-spacing:1px;">⚡ Node Agent Runtime Architecture (NARA)</p>
            <p style="margin:0; font-size:0.9rem; color:#cbd5e1 !important; line-height:1.5;">
              Decentralized node daemon running continuously (24/7/365). Fully secured via <strong>x402 Micropayment Protocol gateways</strong> on Base Mainnet, ensuring cryptographically verified state validation and absolute data sovereignty.
            </p>
          </div>

          <!-- Real-Time Ecosystem Pricing Metrics -->
          <div style="margin-bottom:28px;">
            <h4 style="color:#fbbf24 !important; margin:0 0 14px 0; font-weight:800; letter-spacing:1px; text-transform:uppercase; font-size:0.85rem;">📦 Real-Time Matrix Pricing & Ledger Index</h4>
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
              <div style="background:#111827; border:1px solid #1f2937; border-radius:8px; padding:12px 16px;">
                <span style="font-size:0.75rem; color:#9ca3af !important; display:block; text-transform:uppercase;">Gold Reserve (PAXG)</span>
                <span style="font-size:1rem; font-weight:700; color:#facc15 !important; font-family:monospace;">${matrixData.goldPrice}</span>
              </div>
              <div style="background:#111827; border:1px solid #1f2937; border-radius:8px; padding:12px 16px;">
                <span style="font-size:0.75rem; color:#9ca3af !important; display:block; text-transform:uppercase;">Physical Silver</span>
                <span style="font-size:1rem; font-weight:700; color:#e2e8f0 !important; font-family:monospace;">${matrixData.silverPrice}</span>
              </div>
              <div style="background:#111827; border:1px solid #1f2937; border-radius:8px; padding:12px 16px;">
                <span style="font-size:0.75rem; color:#9ca3af !important; display:block; text-transform:uppercase;">Bitcoin Ledger</span>
                <span style="font-size:1rem; font-weight:700; color:#fb923c !important; font-family:monospace;">${matrixData.btcPrice}</span>
              </div>
              <div style="background:#111827; border:1px solid #1f2937; border-radius:8px; padding:12px 16px;">
                <span style="font-size:0.75rem; color:#9ca3af !important; display:block; text-transform:uppercase;">Ethereum Gas (Base)</span>
                <span style="font-size:1rem; font-weight:700; color:#60a5fa !important; font-family:monospace;">${matrixData.ethPrice}</span>
              </div>
            </div>
          </div>

          <!-- Footer Actions & Verified Communication Links -->
          <div style="border-top:1px dashed #334155; padding-top:20px; margin-top:10px; display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
            <span style="font-size:0.8rem; color:#94a3b8 !important; width:100%; margin-bottom:4px; font-weight:600;">Verified Communication Matrices:</span>
            <a href="https://farcaster.xyz/geminidapp" style="background:transparent; border:1px solid #00c0ff; padding:8px 16px; color:#00c0ff !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">🌐 Farcaster Grid</a>
            <a href="https://mstdn.social/@geminidapp" style="background:transparent; border:1px solid #6366f1; padding:8px 16px; color:#6366f1 !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">💬 Mastodon Feed</a>
            <a href="https://web3-social-connect.web.app" style="background:transparent; border:1px solid #fbbf24; padding:8px 16px; color:#fbbf24 !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">👑 Sovereign Web App</a>
          </div>

        </div>
      `
    };

    console.log("📡 Transmitting redesigned high-end briefing straight to network timeline...");
    const res = await blogger.posts.insert({ blogId, requestBody: postPayload, isDraft: false });
    console.log(`\n✅ REAL-TIME SIGNAL BROADCAST DEPLOYED LIVE:\n🔗 ${res.data.url}`);

    // Automatically log success telemetry to Google Analytics via Measurement Protocol
    await sendEvent('blogger_post_published', { 
      post_status: 'success', 
      platform: 'blogger',
      nara_status: 'active_24_7' 
    });

  } catch (error) {
    console.error("\n❌ CRITICAL API EXCEPTION:", error.message);
  }
}

// FIXED ENTRY HORIZON: Positioned safely at the floor of the file outside processing loops
if (process.argv[2]) {
  const smartphoneRawInput = process.argv[2];
  
  const mockPayload = {
    title: `📡 Sovereign Node Broadcast & Telemetry Report — ${new Date().toLocaleDateString()}`,
    bodyText: smartphoneRawInput,
    goldPrice: "PAXG_INDEX_SYNC",
    silverPrice: "SPOT_VERIFIED",
    btcPrice: "LEDGER_SECURE",
    ethPrice: "BASE_ACTIVE"
  };
  
  publishCryptoMatrixToBlog(mockPayload).catch(err => {
    console.error("❌ Pipeline Bridge execution exception:", err.message);
  });
}
