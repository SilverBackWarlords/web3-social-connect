import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const PORT = process.env.PORT || 3000;
const BASE_RPC_URL = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
const GA4_MEASUREMENT_ID = 'G-H1CE1JM74N';
const GA4_API_SECRET = process.env.GA4_API_SECRET;

const BASE_TOKENS = {
  ETH: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE',
  USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  WETH: '0x4200000000000000000000000000000000000006'
};

const REWARDS_FILE = path.join(__dirname, 'tap_rewards.json');
function getRewardsStore() {
  try {
    if (!fs.existsSync(REWARDS_FILE)) fs.writeFileSync(REWARDS_FILE, JSON.stringify({}));
    return JSON.parse(fs.readFileSync(REWARDS_FILE, 'utf8'));
  } catch (e) {
    return {};
  }
}
function saveRewardsStore(store) {
  try {
    fs.writeFileSync(REWARDS_FILE, JSON.stringify(store, null, 2));
  } catch (e) {}
}

async function sendGaServerEvent(eventName, eventParams = {}) {
  if (!GA4_API_SECRET) return;
  try {
    const url = `https://www.google-analytics.com/mp/collect?measurement_id=${GA4_MEASUREMENT_ID}&api_secret=${GA4_API_SECRET}`;
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: 'backend_daemon_bot',
        events: [{ name: eventName, params: eventParams }]
      })
    });
  } catch (err) {
    console.error('⚠️ GA4 Telemetry Dispatch Error:', err.message);
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const urlObj = new URL(req.url, `http://${req.headers.host}`);
  const pathname = urlObj.pathname;

  let body = '';
  if (req.method === 'POST') {
    for await (const chunk of req) {
      body += chunk;
    }
  }

  let data = {};
  try {
    if (body) data = JSON.parse(body);
  } catch (e) {}

  // 1. Health Check
  if (pathname === '/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: "ok", timestamp: Date.now() }));
  }

  // 2. Farcaster Webhook (Store Notification Details + GA4 Bridge)
  if (pathname === '/api/farcaster-webhook' && req.method === 'POST') {
    const fid = data.untrustedData?.fid || data.fid || '3342325';
    const event = data.event || 'frame_interaction';
    const notificationDetails = data.untrustedData?.notificationDetails || data.notificationDetails;

    console.log(`🔗 [Native Server] Farcaster event [${event}] from FID: ${fid}`);

    if (notificationDetails) {
      const store = getRewardsStore();
      const userId = String(fid);
      if (!store[userId]) store[userId] = { fid, goldBalance: 0, tapCount: 0 };
      store[userId].notificationDetails = notificationDetails;
      saveRewardsStore(store);
      console.log(`🔔 Stored Farcaster notification token for FID ${fid}`);
    }

    await sendGaServerEvent('farcaster_webhook_event', { event, fid: String(fid) });

    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ success: true, message: "Webhook processed and bridged to GA4." }));
  }

  // 3. Farcaster Frame Push Notification Dispatch
  if (pathname === '/api/farcaster-notify' && req.method === 'POST') {
    try {
      const { fid, title, body: msgBody } = data;
      if (!fid || !title || !msgBody) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'fid, title, and body are required.' }));
      }

      const store = getRewardsStore();
      const userRecord = store[String(fid)];
      const notifDetails = userRecord?.notificationDetails;

      if (!notifDetails || !notifDetails.url || !notifDetails.token) {
        // Return simulated success if no live notification token exists yet
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({
          success: true,
          mode: 'SIMULATED_NOTIFICATION',
          message: `Notification simulated for FID ${fid}: "${title} - ${msgBody}"`
        }));
      }

      const pushRes = await fetch(notifDetails.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationId: crypto.randomUUID(),
          title,
          body: msgBody,
          targetUrl: 'https://web3-social-connect.web.app',
          tokens: [notifDetails.token]
        })
      });

      const pushData = await pushRes.json();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, result: pushData }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // 4. Base L2 Transaction Receipt Verification
  if (pathname === '/api/verify-tx' && req.method === 'POST') {
    try {
      const { txHash, expectedAddress } = data;
      if (!txHash) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Missing transaction hash (txHash)' }));
      }

      const rpcRes = await fetch(BASE_RPC_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: "2.0", method: "eth_getTransactionReceipt", params: [txHash], id: 1 })
      });

      const rpcData = await rpcRes.json();
      const receipt = rpcData?.result;

      if (!receipt) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ verified: false, message: 'Transaction pending or not found on Base L2' }));
      }

      const isSuccess = receipt.status === '0x1';
      const isMatchingTarget = expectedAddress 
        ? receipt.to?.toLowerCase() === expectedAddress.toLowerCase() 
        : true;

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        verified: isSuccess && isMatchingTarget,
        blockNumber: parseInt(receipt.blockNumber, 16),
        blockHash: receipt.blockHash,
        from: receipt.from,
        to: receipt.to,
        gasUsed: parseInt(receipt.gasUsed, 16),
        status: isSuccess ? "SUCCESS" : "REVERTED",
        naraCertId: `NARA-RWA-BASE-${receipt.blockNumber}-${txHash.slice(2, 10).toUpperCase()}`
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // 5. Stripe Checkout Session Creation
  if ((pathname === '/api/create-checkout-session' || pathname === '/api/stripe/create-checkout') && req.method === 'POST') {
    try {
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeKey) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: "STRIPE_SECRET_KEY not configured" }));
      }

      const itemName = data.itemName || 'Sovereign Minting Pass';
      const priceCents = data.amountInCents || 7500;
      const frontendUrl = 'https://web3-social-connect.web.app';

      const params = new URLSearchParams();
      params.append('payment_method_types[0]', 'card');
      params.append('line_items[0][price_data][currency]', 'usd');
      params.append('line_items[0][price_data][product_data][name]', itemName);
      params.append('line_items[0][price_data][unit_amount]', String(priceCents));
      params.append('line_items[0][quantity]', '1');
      params.append('mode', 'payment');
      params.append('success_url', `${frontendUrl}/?success=true`);
      params.append('cancel_url', `${frontendUrl}/?canceled=true`);

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString()
      });

      const session = await stripeRes.json();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ id: session.id, url: session.url }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // 6. 1inch DEX Swap Quote
  if (pathname === '/api/1inch/quote' && req.method === 'GET') {
    try {
      const fromToken = urlObj.searchParams.get('from') || 'ETH';
      const toToken = urlObj.searchParams.get('to') || 'USDC';
      const amount = urlObj.searchParams.get('amount') || '1000000000000000';

      const src = BASE_TOKENS[fromToken.toUpperCase()] || fromToken;
      const dst = BASE_TOKENS[toToken.toUpperCase()] || toToken;
      const apiKey = process.env.ONEINCH_API_KEY || process.env.ONE_INCH_API_KEY;

      if (!apiKey) {
        return res.end(JSON.stringify({
          mode: 'SIMULATED_QUOTE',
          from: fromToken,
          to: toToken,
          amount,
          estimatedOutput: '3.250000',
          note: 'ONEINCH_API_KEY not set; returned mock quote.'
        }));
      }

      const queryParams = new URLSearchParams({ src, dst, amount });
      const oneInchRes = await fetch(`https://api.1inch.dev/swap/v6.0/8453/quote?${queryParams.toString()}`, {
        headers: { 'Authorization': `Bearer ${apiKey}`, 'Accept': 'application/json' }
      });
      const quoteData = await oneInchRes.json();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, network: 'Base Mainnet (8453)', quote: quoteData }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // 7. Tap-to-Earn Endpoint
  if (pathname === '/api/tap' && req.method === 'POST') {
    try {
      const { fid, walletAddress } = data;
      if (!fid && !walletAddress) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'User identity required.' }));
      }

      const userId = String(fid || walletAddress);
      const store = getRewardsStore();

      if (!store[userId]) {
        store[userId] = { fid: fid || null, walletAddress: walletAddress || null, goldBalance: 0.01, tapCount: 1 };
      } else {
        store[userId].goldBalance = Number((store[userId].goldBalance + 0.01).toFixed(4));
        store[userId].tapCount += 1;
      }
      store[userId].lastTapped = new Date().toISOString();
      saveRewardsStore(store);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, message: 'Tap recorded successfully!', data: store[userId] }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  // Serve Static Frontend Assets
  if (req.method === 'GET') {
    let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
    if (pathname === '/api-client.js') filePath = path.join(__dirname, 'api-client.js');

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath);
      const map = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
      res.writeHead(200, { 'Content-Type': map[ext] || 'text/plain' });
      return res.end(fs.readFileSync(filePath));
    }
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: "Endpoint not found" }));
});

server.listen(PORT, () => {
  console.log(`🚀 Zero-Dependency Native Backend active on port ${PORT}`);
});
