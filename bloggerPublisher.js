import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { google } from 'googleapis';
import { sendEvent } from './sendGaEvent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

function loadTokenData(tokenPath) {
  if (process.env.BLOGGER_TOKEN_JSON) {
    return JSON.parse(process.env.BLOGGER_TOKEN_JSON);
  }
  if (fs.existsSync(tokenPath)) {
    return JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  }
  return null;
}

export async function publishBriefingToBlog(briefingData) {
  const blogId = process.env.BLOGGER_BLOG_ID || "5334208007255152285";
  const clientId = process.env.BLOGGER_CLIENT_ID;
  const clientSecret = process.env.BLOGGER_CLIENT_SECRET;
  const measurementId = process.env.GA4_MEASUREMENT_ID || process.env.MEASUREMENT_ID;
  const apiSecret = process.env.GA4_API_SECRET || process.env.API_SECRET;
  const tokenPath = path.resolve(__dirname, 'blogger_token.json');

  const timestamp = new Date().toLocaleString();
  const title = briefingData.title || `🔱 Sovereign Hub Update — ${new Date().toLocaleDateString()}`;
  const htmlContent = `
    <div style="background:#090d16; border:1px solid #1e293b; border-radius:12px; padding:28px; font-family:'Inter', system-ui, -apple-system, sans-serif; color:#e2e8f0 !important; max-width:720px; margin:0 auto; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #334155; padding-bottom:16px; margin-bottom:24px;">
        <div>
          <span style="background:rgba(0, 192, 255, 0.15); color:#00c0ff !important; font-size:0.75rem; font-weight:800; padding:6px 12px; border-radius:20px; text-transform:uppercase; letter-spacing:1.5px; border:1px solid rgba(0, 192, 255, 0.3);">🟢 BASE L2 ACTIVE</span>
        </div>
        <div style="font-size:0.8rem; color:#94a3b8 !important; font-family:monospace;">
          TIMESTAMP: ${timestamp}
        </div>
      </div>

      <div style="margin-bottom:28px;">
        <div style="font-size:1.05rem; line-height:1.7; color:#f8fafc !important; font-weight:400; margin:0;">
          ${briefingData.bodyText}
        </div>
      </div>

      <div style="background:#0f172a; border-left:4px solid #00c0ff; border-radius:0 8px 8px 0; padding:16px 20px; margin-bottom:28px;">
        <p style="margin:0 0 8px 0; font-size:0.85rem; font-weight:700; color:#38bdf8 !important; text-transform:uppercase; letter-spacing:1px;">⚡ Sovereign Hub &amp; Base L2 Utility</p>
        <p style="margin:0; font-size:0.9rem; color:#cbd5e1 !important; line-height:1.5;">
          Play Midday Cipher Quest, stack Gold points, and explore the Sovereign Hub Mini App on Base L2 with seamless Google Pay, PayPal Business, and on-chain checkout support.
        </p>
      </div>

      <div style="border-top:1px dashed #334155; padding-top:20px; margin-top:10px; display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
        <span style="font-size:0.8rem; color:#94a3b8 !important; width:100%; margin-bottom:4px; font-weight:600;">Verified Communication &amp; Checkout Links:</span>
        <a href="https://farcaster.xyz/geminidapp" style="background:transparent; border:1px solid #00c0ff; padding:8px 16px; color:#00c0ff !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">🌐 Farcaster</a>
        <a href="https://web3-social-connect.web.app/?utm_source=blogger&amp;utm_medium=referral&amp;utm_campaign=post_to_home_cta" style="background:transparent; border:1px solid #fbbf24; padding:8px 16px; color:#fbbf24 !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">👑 Sovereign Mini App</a>
        <a href="https://www.paypal.biz/rcsdistribution1" style="background:rgba(0, 112, 186, 0.15); border:1px solid #0070ba; padding:8px 16px; color:#38bdf8 !important; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank">💳 PayPal Business</a>
      </div>

      <div style="margin-top:20px; padding:16px; border:1px solid #334155; border-radius:10px; background:#0f172a;">
        <h4 style="margin:0 0 8px 0; color:#fbbf24;">⚡ Explore the Sovereign Hub &amp; Daily Cipher</h4>
        <p style="margin:0 0 12px 0; color:#e2e8f0; line-height:1.5;">
          Catch today's <strong>Daily Cipher</strong>, launch the Base L2 Mini App tools, or pick up <strong>Sovereign Hub</strong> gear directly from the main hub.
        </p>
        <a href="https://web3-social-connect.web.app/?utm_source=blogger&amp;utm_medium=referral&amp;utm_campaign=post_to_home_cta"
           style="display:inline-block; padding:10px 14px; border-radius:8px; background:#fbbf24; color:#0f172a; font-weight:bold; text-decoration:none;" target="_blank">
          Open Sovereign Hub →
        </a>
      </div>
    </div>
  `;

  if (!blogId || !clientId || !clientSecret) {
    throw new Error("Missing BLOGGER_BLOG_ID, BLOGGER_CLIENT_ID, or BLOGGER_CLIENT_SECRET");
  }

  const tokenData = loadTokenData(tokenPath);
  if (!tokenData) {
    throw new Error("Missing Blogger OAuth token (set BLOGGER_TOKEN_JSON or blogger_token.json)");
  }

  console.log("Blogger auth check:", {
    hasBlogId: Boolean(blogId),
    hasClientId: Boolean(clientId),
    hasClientSecret: Boolean(clientSecret),
    hasTokenJsonEnv: Boolean(process.env.BLOGGER_TOKEN_JSON),
    tokenKeys: Object.keys(tokenData)
  });

  try {
    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, 'http://localhost:8080/');
    oAuth2Client.setCredentials(tokenData);

    oAuth2Client.on('tokens', (tokens) => {
      const updatedTokens = { ...tokenData, ...tokens };
      if (fs.existsSync(path.dirname(tokenPath))) {
        fs.writeFileSync(tokenPath, JSON.stringify(updatedTokens, null, 2), 'utf8');
      }
      console.log('⚡ [Blogger Auth]: Refreshed OAuth token');
    });

    await oAuth2Client.getAccessToken();

    const blogger = google.blogger({ version: 'v3', auth: oAuth2Client });
    const postPayload = {
      kind: "blogger#post",
      title,
      content: htmlContent
    };

    console.log("📡 Transmitting briefing to Blogger...");
    const res = await blogger.posts.insert({ blogId, requestBody: postPayload, isDraft: false });
    console.log(`\n✅ REAL-TIME SIGNAL BROADCAST DEPLOYED LIVE:\n🔗 ${res.data.url}`);

    try {
      await sendEvent(
        'blogger_post_published',
        {
          post_status: 'success',
          platform: 'blogger',
          network: 'base_l2'
        },
        { measurementId, apiSecret }
      );
    } catch {
      // Non-blocking analytics error
    }
  } catch (error) {
    const draftsDir = path.resolve(__dirname, 'drafts');
    fs.mkdirSync(draftsDir, { recursive: true });
    fs.writeFileSync(
      path.join(draftsDir, 'latest-blogger-post.html'),
      `<!-- Title: ${title} -->\n${htmlContent.trim()}\n`,
      'utf8'
    );
    console.error("💾 Saved fallback HTML post to drafts/latest-blogger-post.html");
    throw error;
  }
}

export const publishCryptoMatrixToBlog = publishBriefingToBlog;

if (process.argv[1] === __filename && process.argv[2]) {
  const smartphoneRawInput = process.argv[2];

  const mockPayload = {
    title: `📡 Sovereign Node Broadcast — ${new Date().toLocaleDateString()}`,
    bodyText: smartphoneRawInput
  };

  publishBriefingToBlog(mockPayload).catch(err => {
    console.error("❌ Pipeline Bridge execution exception:", err.message);
  });
}
