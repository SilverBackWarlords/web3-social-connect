import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { google } from 'googleapis';
import { sendEvent } from './sendGaEvent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (!globalThis.__sovereignEnvLoaded) {
  dotenv.config({ path: path.resolve(__dirname, '.env'), override: true });
  globalThis.__sovereignEnvLoaded = true;
}

function loadTokenData(tokenPath) {
  if (process.env.BLOGGER_TOKEN_JSON) {
    return JSON.parse(process.env.BLOGGER_TOKEN_JSON);
  }
  if (fs.existsSync(tokenPath)) {
    return JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
  }
  return null;
}

export function buildBlogHtml(briefingData = {}) {
  const timestamp = new Date().toLocaleString();
  const highlightTitle = briefingData.highlightTitle || '⚡ Sovereign Hub & Base L2 Utility';
  const highlightText =
    briefingData.highlightText ||
    'Meet the Shopping Assistant, play Midday Cipher Quest (+50.00 Sovereign Gold), and explore the Base L2 Mini App with Google Pay, PayPal Business, and on-chain checkout.';
  const ctaLabel = briefingData.ctaLabel || 'Open Sovereign Hub →';
  const ctaUrl =
    briefingData.ctaUrl ||
    '[https://web3-social-connect.web.app/?utm_source=blogger&utm_medium=referral&utm_campaign=post_to_home_cta](https://web3-social-connect.web.app/?utm_source=blogger&utm_medium=referral&utm_campaign=post_to_home_cta)';

  return `
    <div style="background:#090d16; border:1px solid #1e293b; border-radius:12px; padding:28px; font-family:'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color:#e2e8f0; max-width:720px; margin:0 auto; box-shadow: 0 10px 30px rgba(0,0,0,0.45);">
      <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; align-items:center; border-bottom:1px solid #334155; padding-bottom:16px; margin-bottom:24px;">
        <div>
          <span style="background:rgba(0, 192, 255, 0.15); color:#38bdf8; font-size:0.75rem; font-weight:800; padding:6px 12px; border-radius:20px; text-transform:uppercase; letter-spacing:1.5px; border:1px solid rgba(0, 192, 255, 0.35);">🟢 BASE L2 ACTIVE</span>
        </div>
        <div style="font-size:0.8rem; color:#94a3b8; font-family:monospace;">
          ${timestamp}
        </div>
      </div>

      <div style="margin-bottom:24px; font-size:1.02rem; line-height:1.7; color:#f8fafc;">
        ${briefingData.bodyText || ''}
      </div>

      <div style="background:#0f172a; border-left:4px solid #00c0ff; border-radius:0 8px 8px 0; padding:16px 20px; margin-bottom:24px;">
        <p style="margin:0 0 6px 0; font-size:0.85rem; font-weight:700; color:#38bdf8; text-transform:uppercase; letter-spacing:1px;">${highlightTitle}</p>
        <p style="margin:0; font-size:0.92rem; color:#cbd5e1; line-height:1.55;">
          ${highlightText}
        </p>
      </div>

      <div style="margin-bottom:24px; padding:18px; border:1px solid #334155; border-radius:10px; background:#0f172a;">
        <h4 style="margin:0 0 8px 0; color:#fbbf24; font-size:1rem;">🚀 Daily Hub Loop: Assistant, Cipher &amp; Merch</h4>
        <p style="margin:0 0 14px 0; color:#e2e8f0; line-height:1.55; font-size:0.94rem;">
          Use the <strong>Shopping Assistant</strong> for quick item discovery, claim today's <strong>Midday Cipher Quest</strong> (+50.00 Gold), and check out with <strong>Google Pay</strong>, <strong>PayPal Business</strong>, or <strong>Base L2</strong>.
        </p>
        <a href="${ctaUrl}"
           style="display:inline-block; padding:10px 16px; border-radius:8px; background:#fbbf24; color:#0f172a; font-weight:700; text-decoration:none; font-size:0.9rem;" target="_blank" rel="noopener noreferrer">
          ${ctaLabel}
        </a>
      </div>

      <div style="border-top:1px dashed #334155; padding-top:18px; display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
        <span style="font-size:0.8rem; color:#94a3b8; width:100%; margin-bottom:4px; font-weight:600;">Verified Hub &amp; Checkout Channels:</span>
        <a href="[https://farcaster.xyz/geminidapp](https://farcaster.xyz/geminidapp)" style="background:transparent; border:1px solid #00c0ff; padding:8px 14px; color:#38bdf8; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank" rel="noopener noreferrer">🌐 Farcaster</a>
        <a href="[https://web3-social-connect.web.app/?utm_source=blogger&amp;utm_medium=referral&amp;utm_campaign=post_to_home_cta](https://web3-social-connect.web.app/?utm_source=blogger&amp;utm_medium=referral&amp;utm_campaign=post_to_home_cta)" style="background:transparent; border:1px solid #fbbf24; padding:8px 14px; color:#fbbf24; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank" rel="noopener noreferrer">👑 Sovereign Mini App</a>
        <a href="[https://www.paypal.biz/rcsdistribution1](https://www.paypal.biz/rcsdistribution1)" style="background:rgba(0, 112, 186, 0.15); border:1px solid #0070ba; padding:8px 14px; color:#38bdf8; text-transform:uppercase; font-weight:700; border-radius:6px; text-decoration:none; font-size:0.75rem; letter-spacing:0.5px;" target="_blank" rel="noopener noreferrer">💳 PayPal Business</a>
      </div>
    </div>
  `.trim();
}

export async function publishBriefingToBlog(briefingData) {
  const blogId = process.env.BLOGGER_BLOG_ID || "5334208007255152285";
  const clientId = process.env.BLOGGER_CLIENT_ID;
  const clientSecret = process.env.BLOGGER_CLIENT_SECRET;
  const measurementId = process.env.GA4_MEASUREMENT_ID || process.env.MEASUREMENT_ID;
  const apiSecret = process.env.GA4_API_SECRET || process.env.API_SECRET;
  const tokenPath = path.resolve(__dirname, 'blogger_token.json');

  const title = briefingData.title || `⚡ Sovereign Hub Update — ${new Date().toLocaleDateString()}`;
  const htmlContent = buildBlogHtml(briefingData);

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
      if (!tokens || (!tokens.access_token && !tokens.refresh_token)) return;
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
          network: 'base_l2',
          feature: briefingData.featureKey || 'general'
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
      `<!-- Title: ${title} -->\n${htmlContent}\n`,
      'utf8'
    );
    console.error("💾 Saved fallback HTML post to drafts/latest-blogger-post.html");
    throw error;
  }
}

export const publishCryptoMatrixToBlog = publishBriefingToBlog;

if (process.argv[1] === __filename && process.argv[2]) {
  const smartphoneRawInput = process.argv.slice(2).join(' ');

  const mockPayload = {
    title: `⚡ Sovereign Node Broadcast — ${new Date().toLocaleDateString()}`,
    bodyText: `<p>${smartphoneRawInput}</p>`
  };

  publishBriefingToBlog(mockPayload).catch(err => {
    console.error("❌ Pipeline Bridge execution exception:", err.message);
  });
}
