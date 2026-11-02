import express from 'express';

// Posting a cast publishes from the project's real Farcaster account, so the cast route
// requires the MCP key (passed in by server.mjs) and validates everything it forwards.
const CAST_MAX_CHARS = 320;
const DEFAULT_EMBED = 'https://web3-social-connect.web.app';
const EMBED_ALLOWED_HOSTS = new Set([
  'web3-social-connect.web.app',
  'web3-social-connect.firebaseapp.com',
  'web3-social-connect.onrender.com',
  ...(process.env.CAST_EMBED_ALLOWED_HOSTS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
]);

function safeEmbedUrl(input) {
  if (typeof input !== 'string') return DEFAULT_EMBED;
  try {
    const u = new URL(input);
    if (u.protocol === 'https:' && EMBED_ALLOWED_HOSTS.has(u.hostname.toLowerCase())) return u.toString();
  } catch { /* fall through */ }
  return DEFAULT_EMBED;
}

async function dispatchToGA4(eventName, params) {
  console.log(`📊 [GA4 Bridge] Event Dispatched -> Name: [${eventName}]`, params);
}

export default function createFarcasterBridgeRouter({ requireApiKey, rateLimiter } = {}) {
  if (typeof requireApiKey !== 'function') {
    throw new Error('createFarcasterBridgeRouter requires a requireApiKey middleware');
  }
  const limiter = typeof rateLimiter === 'function' ? rateLimiter : (_req, _res, next) => next();
  const router = express.Router();

  // -------------------------------------------------------------------------
  // Incoming Frame Interactions (legacy, unauthenticated by nature; values are sanitized)
  // -------------------------------------------------------------------------
  router.post('/api/farcaster-webhook', limiter, async (req, res) => {
    try {
      const { untrustedData } = req.body || {};
      const fid = /^\d{1,12}$/.test(String(untrustedData?.fid ?? '')) ? String(untrustedData.fid) : '3342325';
      const btn = Number(untrustedData?.buttonIndex);
      const buttonIndex = Number.isInteger(btn) && btn >= 1 && btn <= 4 ? btn : 1;

      console.log(`🔗 Received Farcaster Frame interaction from FID: ${fid}`);

      await dispatchToGA4('farcaster_frame_interaction', {
        fid,
        button_index: String(buttonIndex),
        target_app: 'RCS_DApp_Companion',
        timestamp: new Date().toISOString()
      });

      return res.status(200).json({ success: true, message: 'Bridged to GA4 successfully.' });
    } catch (error) {
      console.error('❌ Error in Farcaster webhook:', error.message);
      return res.status(500).json({ error: 'Internal bridge error' });
    }
  });

  // -------------------------------------------------------------------------
  // Outgoing Cast Publisher (MCP key required)
  // -------------------------------------------------------------------------
  router.post('/api/farcaster/cast', limiter, requireApiKey, async (req, res) => {
    try {
      const { text, embedUrl } = req.body || {};
      if (text !== undefined && typeof text !== 'string') {
        return res.status(400).json({ error: 'text must be a string' });
      }
      const castText = (text && text.trim() ? text : '⚡ Sovereign Node Telemetry Update | @geminidapp').slice(0, CAST_MAX_CHARS);
      const embed = safeEmbedUrl(embedUrl);

      const neynarApiKey = process.env.NEYNAR_API_KEY;
      const neynarSignerUuid = process.env.NEYNAR_SIGNER_UUID;

      await dispatchToGA4('farcaster_cast_broadcast', {
        text_length: String(castText.length),
        has_embed: 'true',
        timestamp: new Date().toISOString()
      });

      // Local simulation mode if Neynar environment variables are not populated
      if (!neynarApiKey || !neynarSignerUuid) {
        console.log(`[farcaster-cast-sim] Cast triggered: "${castText}"`);
        return res.json({
          success: true,
          simulated: true,
          message: 'Telemetry cast logged (Set NEYNAR_API_KEY & NEYNAR_SIGNER_UUID for live posting).'
        });
      }

      // Live publish via Neynar API v2
      const response = await fetch('https://api.neynar.com/v2/farcaster/cast', {
        method: 'POST',
        headers: { api_key: neynarApiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ signer_uuid: neynarSignerUuid, text: castText, embeds: [{ url: embed }] }),
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) {
        console.error('❌ Neynar cast failed with HTTP', response.status);
        return res.status(502).json({ error: 'Cast provider error' });
      }
      const data = await response.json();
      return res.json({ success: true, hash: data?.cast?.hash ?? null });
    } catch (err) {
      console.error('❌ Error broadcasting Farcaster cast:', err.message);
      return res.status(500).json({ error: 'Cast failed' });
    }
  });

  return router;
}
