// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Telegram Sovereign Alert Dispatcher
// =============================================================
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

async function sendTelegramAlert(message) {
  if (!TOKEN || !CHAT_ID) {
    console.error('❌ Telegram Bot Token or Chat ID missing in .env');
    return false;
  }

  const url = `https://api.telegram.org/bot${TOKEN}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text: `🚨 [RCS SOVEREIGN ALERT]\n\n${message}`,
        parse_mode: 'Markdown'
      })
    });

    const data = await response.json();
    if (data.ok) {
      console.log('✅ Telegram alert sent successfully.');
      return true;
    } else {
      console.error('❌ Telegram API error:', data.description);
      return false;
    }
  } catch (err) {
    console.error('❌ Failed to send Telegram alert:', err.message);
    return false;
  }
}

// Standalone execution test
if (process.argv[1] === import.meta.url.slice(7)) {
  const alertText = process.argv[2] || 'Sovereign agent online and monitoring asset liquidity channels.';
  sendTelegramAlert(alertText);
}

export { sendTelegramAlert };
