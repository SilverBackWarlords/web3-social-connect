import fetch from 'node-fetch';

export async function sendTelegramAlert(messageText) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
        console.warn("⚠️ Telegram credentials missing. Skipping notification.");
        return;
    }

    const url = `https://api.telegram.org/bot${token}/sendMessage`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text: messageText,
                parse_mode: 'HTML'
            })
        });

        const data = await response.json();
        if (!data.ok) {
            console.error("❌ Telegram API Error:", data.description);
        } else {
            console.log("📨 Telegram alert sent successfully!");
        }
    } catch (error) {
        console.error("❌ Failed to send Telegram notification:", error.message);
    }
}
