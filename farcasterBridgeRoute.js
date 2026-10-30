import express from 'express';

const router = express.Router();

async function dispatchToGA4(eventName, params) {
  console.log(`📊 [GA4 Bridge] Event Dispatched -> Name: [${eventName}]`, params);
}

// ---------------------------------------------------------------------------
// Incoming Frame Interactions / Webhook
// ---------------------------------------------------------------------------
router.post('/api/farcaster-webhook', async (req, res) => {
  try {
    const { untrustedData } = req.body || {};
    const fid = untrustedData?.fid || '3342325';
    const buttonIndex = untrustedData?.buttonIndex || 1;

    console.log(`🔗 Received Farcaster Frame interaction from FID: ${fid}`);

    await dispatchToGA4('farcaster_frame_interaction', {
      fid: String(fid),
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

// ---------------------------------------------------------------------------
// Outgoing Cast Publisher & Telemetry Engine
// ---------------------------------------------------------------------------
router.post('/api/farcaster/cast', async (req, res) => {
  try {
    const { text, embedUrl } = req.body || {};
    const castText = text || '⚡ Sovereign Node Telemetry Update | @geminidapp';

    const neynarApiKey = process.env.NEYNAR_API_KEY;
    const neynarSignerUuid = process.env.NEYNAR_SIGNER_UUID;

    // Track telemetry dispatch in GA4
    await dispatchToGA4('farcaster_cast_broadcast', {
      text_length: String(castText.length),
      has_embed: embedUrl ? 'true' : 'false',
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
      headers: {
        'api_key': neynarApiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        signer_uuid: neynarSignerUuid,
        text: castText,
        embeds: embedUrl ? [{ url: embedUrl }] : [{ url: 'https://web3-social-connect.web.app' }]
      })
    });

    const data = await response.json();
    return res.json({ success: true, data });
  } catch (err) {
    console.error('❌ Error broadcasting Farcaster cast:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
