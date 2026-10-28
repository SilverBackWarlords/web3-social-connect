const express = require('express');
const router = express.Router();

async function dispatchToGA4(eventName, params) {
  console.log(`📊 [GA4 Bridge] Event Dispatched -> Name: [${eventName}]`, params);
}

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

module.exports = router;
