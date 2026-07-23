import dotenv from 'dotenv';
dotenv.config();

export async function publishCryptoMatrixToBlog(matrixData) {
  const blogId = process.env.BLOGGER_BLOG_ID;
  const apiKey = process.env.BLOGGER_API_KEY;

  if (!blogId || !apiKey) {
    console.error("❌ CONFIGURATION FAULT: Blogger variables missing from env.");
    return;
  }

  const endpoint = `https://googleapis.com{blogId}/posts?key=${apiKey}`;
  const timestamp = new Date().toLocaleDateString();

  const postPayload = {
    kind: "blogger#post",
    title: `🔱 RCS Sovereign Liquidity Ledger Report - ${timestamp}`,
    content: `
      <div style="background:#03060f;color:#f1f5f9;font-family:monospace;padding:20px;border:1px solid #d4af37;border-radius:8px;">
        <h3 style="color:#d4af37;margin-top:0;">🏅 LIVE COMMODITIES & CRYPTO MATRIX</h3>
        <p style="color:#8a99ad;font-size:0.85rem;">Broadcasted via RCS Enterprise Automated Data Lines</p>
        <hr style="border:0;border-top:1px solid #2e3b4e;margin:15px 0;" />
        <ul style="list-style:none;padding:0;line-height:1.8;">
          <li>🥇 <strong>Gold Price:</strong> <span style="color:#39ff14;">${matrixData.goldPrice || "$2,360.32"}</span></li>
          <li>🥈 <strong>Silver Price:</strong> <span style="color:#39ff14;">${matrixData.silverPrice || "$29.45"}</span></li>
          <li>₿ <strong>Bitcoin (BTC):</strong> <span style="color:#00f0ff;">${matrixData.btcPrice || "$92,458.37"}</span></li>
          <li>🖲️ <strong>Ripple (XRP):</strong> <span style="color:#00f0ff;">${matrixData.xrpPrice || "$0.6564"}</span></li>
          <li>💎 <strong>Ethereum (ETH):</strong> <span style="color:#00f0ff;">${matrixData.ethPrice || "$3,120.50"}</span></li>
          <li>☀️ <strong>Solana (SOL):</strong> <span style="color:#00f0ff;">${matrixData.solPrice || "$145.25"}</span></li>
        </ul>
        <hr style="border:0;border-top:1px solid #2e3b4e;margin:15px 0;" />
        <p style="font-size:0.75rem;color:#94a3b8;margin:0;">Sovereign Node Verification Status: <strong>PROD_ACTIVE</strong></p>
      </div>
    `
  };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(postPayload)
    });

    const resJson = await response.json();

    if (response.ok) {
      console.log(`\n✅ BLOG POST PUBLISHED SUCCESSFULLY!`);
      console.log(`🔗 Target URL: ${resJson.url}`);
    } else {
      console.error(`\n❌ BLOGGER API EXCEPTION:`, resJson.error?.message || "Unknown Error");
    }
  } catch (error) {
    console.error("\n❌ NETWORK FAULT DURING BLOG BROADCAST:", error.message);
  }
}
