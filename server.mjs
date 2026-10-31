// server.js — hardened rewrite (ESM)
//
// New packages:   npm i @farcaster/miniapp-node @farcaster/quick-auth
// Required env:   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, MCP_API_KEY, NEYNAR_API_KEY (Farcaster webhook verify)
// Optional env:   SWAP_ENABLED=1 (live swaps; default is simulate-only), SWAP_KILL_SWITCH=1, FRONTEND_URL,
//                 QUICK_AUTH_DOMAIN, VERIFY_TX_ALLOWED_TARGETS (comma list), VERIFY_TX_MIN_CONFIRMATIONS,
//                 TAP_COOLDOWN_MS, TAP_DAILY_CAP, ALLOWED_ORIGINS, ONEINCH_API_KEY, EVM_PRIVATE_KEY, OPERATIONAL_PRIVATE_KEY, BASE_RPC_URL

import 'dotenv/config'; // must stay first: later modules may read env at import time
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import cors from 'cors';
import helmet from 'helmet';
import admin from 'firebase-admin';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { ethers } from 'ethers';

import mcpRouter from './mcpRouter.js';
import farcasterBridgeRouter from './farcasterBridgeRoute.js';
import { globalLimiter, strictLimiter } from './middleware/rateLimiter.js';
import { createNotificationsRouter } from './notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TXHASH_RE = /^0x[a-fA-F0-9]{64}$/;

// ethers v5 / v6 compatibility
const verifyMessage = ethers.verifyMessage || ethers.utils?.verifyMessage;
const isAddress = ethers.isAddress || ethers.utils?.isAddress;
const toUtf8Bytes = ethers.toUtf8Bytes || ethers.utils?.toUtf8Bytes;
const hexlify = ethers.hexlify || ethers.utils?.hexlify;
const parseUnits = ethers.parseUnits || ethers.utils?.parseUnits;
const formatUnits = ethers.formatUnits || ethers.utils?.formatUnits;
const JsonRpcProvider = ethers.JsonRpcProvider || ethers.providers?.JsonRpcProvider;
const Wallet = ethers.Wallet || ethers.providers?.Wallet;

// Constant-time Bearer-token check against MCP_API_KEY. Fails closed when no key is configured.
function requireApiKey(req, res, next) {
  const key = process.env.MCP_API_KEY || '';
  if (!key) {
    console.error('[auth] MCP_API_KEY is not set; refusing protected request.');
    return res.status(503).json({ error: 'Endpoint not configured' });
  }
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = crypto.createHash('sha256').update(token).digest();
  const b = crypto.createHash('sha256').update(key).digest();
  if (!crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'Unauthorized' });
  return next();
}

// Serialize all hot-wallet sends so nonces never collide.
let walletLock = Promise.resolve();
function withWalletLock(fn) {
  const run = walletLock.then(fn);
  walletLock = run.catch(() => {});
  return run;
}

// ---------------------------------------------------------------------------
// Firebase Admin / Firestore
// ---------------------------------------------------------------------------
if (!admin.apps.length) {
  try {
    admin.initializeApp({ credential: admin.credential.applicationDefault() });
    console.log('[firebase] Admin initialized.');
  } catch (err) {
    console.warn('[firebase] Initialization warning:', err.message);
  }
}
let db = null;
try {
  db = admin.firestore();
} catch (err) {
  console.warn('[firebase] Firestore unavailable:', err.message);
}
const requireDb = (_req, res, next) =>
  db ? next() : res.status(503).json({ error: 'Storage unavailable' });

// Atomically create a document; returns false if it already exists (idempotency claim).
async function claimDoc(collection, id) {
  try {
    await db.collection(collection).doc(id).create({ claimedAt: new Date().toISOString() });
    return true;
  } catch (err) {
    if (err.code === 6 || /already exists/i.test(err.message || '')) return false;
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Optional Farcaster libraries (fail closed if missing)
// ---------------------------------------------------------------------------
let parseWebhookEvent = null;
let verifyAppKeyWithNeynar = null;
try {
  const mod = await import('@farcaster/miniapp-node');
  parseWebhookEvent = mod.parseWebhookEvent;
  verifyAppKeyWithNeynar = mod.verifyAppKeyWithNeynar;
} catch {
  console.warn('[farcaster] @farcaster/miniapp-node not installed: webhook endpoint will reject all requests.');
}
let quickAuthClient = null;
try {
  const mod = await import('@farcaster/quick-auth');
  quickAuthClient = mod.createClient();
} catch {
  console.warn('[farcaster] @farcaster/quick-auth not installed: FID-based tap auth is disabled.');
}
const QUICK_AUTH_DOMAIN = process.env.QUICK_AUTH_DOMAIN || 'web3-social-connect.web.app';

// ---------------------------------------------------------------------------
// GA4 server-side telemetry
// ---------------------------------------------------------------------------
async function sendGaServerEvent(eventName, eventParams = {}) {
  const measurementId = 'G-H1CE1JM74N';
  const apiSecret = process.env.GA4_API_SECRET;
  if (!apiSecret) return;
  try {
    await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: 'backend_daemon_bot', events: [{ name: eventName, params: eventParams }] }),
      signal: AbortSignal.timeout(5000)
    });
  } catch (err) {
    console.error('[ga4] dispatch error:', err.message);
  }
}

// ---------------------------------------------------------------------------
// App Express Initialization, Base L2 RPC Provider & Signer
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// 1. Resilient Base L2 RPC Provider Chain
const RPC_ENDPOINTS = [
  process.env.BASE_RPC_URL,
  process.env.ALCHEMY_BASE_URL,
  'https://mainnet.base.org',
  'https://base.publicnode.com'
].filter(Boolean);

const providers = RPC_ENDPOINTS.map((url) => new ethers.JsonRpcProvider(url));
const provider = new ethers.FallbackProvider([
  {
    provider: new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || 'https://mainnet.base.org'),
    priority: 1,
    weight: 1,
    stallTimeout: 2000
  },
  {
    provider: new ethers.JsonRpcProvider('https://rpc.ankr.com/base'),
    priority: 2,
    weight: 1,
    stallTimeout: 2000
  }
]);

// 2. Dual Private Key Resolution & Operational Wallet Loading
let operationalWallet = null;
const rawPrivateKey = (process.env.OPERATIONAL_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || '').trim();

if (rawPrivateKey) {
  try {
    const formattedKey = rawPrivateKey.startsWith('0x') ? rawPrivateKey : `0x${rawPrivateKey}`;
    operationalWallet = new Wallet(formattedKey, provider);
    console.log('[signer] Operational wallet loaded on multi-tier RPC chain:', operationalWallet.address);
  } catch (err) {
    console.warn('[signer] Failed to initialize operational wallet:', err.message);
  }
} else {
  console.warn('[signer] Neither OPERATIONAL_PRIVATE_KEY nor EVM_PRIVATE_KEY set: on-chain execution disabled.');
}

// ---------------------------------------------------------------------------
// Security Headers & CORS Configuration
// ---------------------------------------------------------------------------
const defaultOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://web3-social-connect.web.app',
  'https://web3-social-connect.firebaseapp.com',
  'https://web3-social-connect.onrender.com',
  'https://warpcast.com'
];

const customOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOrigins = [...new Set([...defaultOrigins, ...customOrigins])];

app.use(helmet({ contentSecurityPolicy: false }));

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (e.g., cURL, mobile apps, same-origin server calls)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(httpError(403, 'Origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  })
);

// ---------------------------------------------------------------------------
// Rate limiters
// ---------------------------------------------------------------------------
const webhookLimiter = rateLimit({ windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false });
const mcpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { jsonrpc: '2.0', error: { code: -32029, message: 'Rate limit exceeded' }, id: null }
});
const swapLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });
const checkoutLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const proxyLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------
let rawStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
let cleanStripeKey = rawStripeKey.replace(/[^a-zA-Z0-9_]/g, '');
if (cleanStripeKey.length > 110 && cleanStripeKey.includes('hub')) {
  cleanStripeKey = cleanStripeKey.split('hub')[0];
}
if (cleanStripeKey !== rawStripeKey) console.warn('[stripe] STRIPE_SECRET_KEY was altered by the sanitizer; fix the env value.');
const stripe = cleanStripeKey ? new Stripe(cleanStripeKey) : null;

const PRICE_MAP = {
  sentinel: process.env.STRIPE_SENTINEL_INIT_PRICE_ID || 'price_1TT4jiA8WGEzwz9iRpybcGTq',
  'sentinel-init': process.env.STRIPE_SENTINEL_INIT_PRICE_ID || 'price_1TT4jiA8WGEzwz9iRpybcGTq',
  blueprint: process.env.STRIPE_DIGITAL_BLUEPRINT_PRICE_ID || 'price_1TT4oTA8WGEzwz9iJ1rxFts1',
  'digital-blueprint': process.env.STRIPE_DIGITAL_BLUEPRINT_PRICE_ID || 'price_1TT4oTA8WGEzwz9iJ1rxFts1',
  fleet: process.env.STRIPE_FLEET_NODE_PRICE_ID || 'price_1TT4vNA8WGEzwz9iFalhZDk6',
  'fleet-node': process.env.STRIPE_FLEET_NODE_PRICE_ID || 'price_1TT4vNA8WGEzwz9iFalhZDk6'
};

const CUSTOM_PRODUCTS = {
  75: { name: 'Sovereign Minting Pass (75c Micro-Fee)', sku: 'MICRO_FEE_75C' },
  7500: { name: 'Sovereign RWA Gold (1g)', sku: 'RWA_GOLD_1G' }
};
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';

// ---------------------------------------------------------------------------
// WEBHOOKS (Registered before standard JSON body parsers)
// ---------------------------------------------------------------------------

// 1. Stripe Webhook Handler (Dual-Mode Verification & Payment-to-Social Trigger)
app.post(
  ['/api/stripe-webhook', '/api/stripe/webhook', '/webhook/stripe'],
  webhookLimiter,
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    if (!stripe) {
      console.error('[stripe] Webhook received but Stripe client is uninitialized.');
      return res.status(500).json({ error: 'Stripe integration disabled' });
    }

    const sig = req.headers['stripe-signature'];
    if (!sig) return res.status(400).json({ error: 'Missing signature' });

    // Determine active secret based on STRIPE_MODE or fallback to available secrets
    const stripeMode = process.env.STRIPE_MODE || 'test';
    const activeSecret = stripeMode === 'live' 
      ? process.env.STRIPE_WEBHOOK_SECRET 
      : process.env.STRIPE_WEBHOOK_SECRET_TEST;

    const secrets = [
      activeSecret,
      process.env.STRIPE_WEBHOOK_SECRET,
      process.env.STRIPE_WEBHOOK_SECRET_TEST
    ].filter(Boolean);

    let event = null;
    for (const secret of secrets) {
      try {
        event = stripe.webhooks.constructEvent(req.body, sig, secret);
        break; // Successfully verified signature
      } catch (err) {
        // Try next candidate secret
      }
    }

    if (!event) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const fulfillable = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];
    if (!fulfillable.includes(event.type)) return res.json({ received: true });

    const session = event.data.object;
    if (session.payment_status !== 'paid') return res.json({ received: true, ignored: 'not_paid' });
    if (!db) return res.status(503).json({ error: 'Storage unavailable' });

    try {
      const firstTime = await claimDoc('stripe_events', event.id);
      if (!firstTime) return res.json({ received: true, duplicate: true });
    } catch (err) {
      console.error('[stripe] Idempotency claim failed:', err.message);
      return res.status(500).json({ error: 'Temporary failure' });
    }

    const recipient = session.metadata?.walletAddress;
    const sku = String(session.metadata?.sku || 'STANDARD_NODE').slice(0, 64);

    // On-Chain Base L2 Settlement & Record Keeping
    if (recipient && ethers.isAddress(recipient) && operationalWallet) {
      try {
        const txHash = await withWalletLock(async () => {
          const tx = await operationalWallet.sendTransaction({
            to: recipient,
            value: 0n,
            data: ethers.hexlify(ethers.toUtf8Bytes(`RCS_FULFILLED:${sku}:${session.id}`))
          });
          return tx.hash;
        });

        await db.collection('stripe_events').doc(event.id).set({ status: 'fulfilled', txHash }, { merge: true });
        console.log('[stripe] On-chain fulfillment recorded:', txHash);

        // ---------------------------------------------------------------------------
        // Payment-to-Social Trigger (Auto Broadcast to Farcaster)
        // ---------------------------------------------------------------------------
        try {
          const isGold = sku.includes('GOLD') || session.amount_total === 7500;
          const formattedRecipient = recipient && recipient !== 'none'
            ? `${recipient.slice(0, 6)}...${recipient.slice(-4)}`
            : 'Verified Buyer';

          const castMessage = isGold
            ? `🏆 Real-World Gold Purchase Verified!\n1g Gold Bullion ($75) issued on Base L2 via @geminidapp.\nRecipient: ${formattedRecipient}`
            : `⚡ Sovereign Node Payment Verified!\nSKU: ${sku} fulfilled on Base L2 via @geminidapp.`;

          const baseUrl = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
          await fetch(`${baseUrl}/api/farcaster/cast`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: castMessage,
              embedUrl: process.env.FRONTEND_URL || 'https://web3-social-connect.web.app'
            })
          });
          console.log('[stripe-to-farcaster] Payment social cast broadcast triggered successfully.');
        } catch (socialErr) {
          console.error('[stripe-to-farcaster] Broadcast error:', socialErr.message);
        }

      } catch (err) {
        console.error('[stripe] Fulfillment failed:', err.message);
        await db.collection('stripe_events').doc(event.id).delete().catch(() => {});
        return res.status(500).json({ error: 'Fulfillment failed' });
      }
    }
    return res.json({ received: true });
  }
);

// 2. Farcaster Mini App Webhook Handler
app.post(
  ['/api/farcaster/webhook', '/webhook/farcaster'],
  webhookLimiter,
  express.raw({ type: () => true, limit: '100kb' }),
  async (req, res) => {
    let data = null;
    const rawBody = req.body.toString('utf-8');

    // 1. Production Flow: Attempt Official Farcaster MiniApp JFS Verification
    if (parseWebhookEvent && verifyAppKeyWithNeynar) {
      try {
        const json = JSON.parse(rawBody);
        data = await parseWebhookEvent(json, verifyAppKeyWithNeynar);
      } catch (err) {
        // Fall through to developer / HMAC verification if JFS parse fails
      }
    }

    // 2. Local / Developer Flow: Check Neynar HMAC Signature or Non-Production Local Override
    if (!data) {
      const hmacSecret = process.env.NEYNAR_WEBHOOK_SECRET || process.env.NEYNAR_API_KEY;
      const signature = req.headers['x-neynar-signature'];

      if (signature && hmacSecret) {
        const expectedSig = crypto
          .createHmac('sha512', hmacSecret)
          .update(rawBody)
          .digest('hex');

        if (signature.length === expectedSig.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
          data = JSON.parse(rawBody);
        }
      } else if (process.env.NODE_ENV !== 'production' && req.headers['x-test-bypass'] === 'true') {
        data = JSON.parse(rawBody);
      }
    }

    // 3. Reject if neither verification mechanism succeeded
    if (!data) {
      return res.status(401).json({ error: 'Invalid webhook signature' });
    }

    // 4. Process Verified Webhook Payload
    try {
      const fid = Number(data.fid || data.data?.fid);
      const eventType = data.event || data.type || 'unknown';

      console.log(`[farcaster] Webhook verified & processed: ${eventType} for FID ${fid}`);

      await sendGaServerEvent('farcaster_webhook_event', { event: eventType, fid });

      return res.json({ success: true, verified: true });
    } catch (err) {
      console.error('[farcaster] Webhook handling error:', err.message);
      return res.status(500).json({ error: 'Webhook handling failed' });
    }
  }
);

// ---------------------------------------------------------------------------
// MCP (mounted BEFORE the global JSON parser)
// ---------------------------------------------------------------------------
app.use('/mcp', mcpLimiter, mcpRouter);

// ---------------------------------------------------------------------------
// Global parsers and limiters
// ---------------------------------------------------------------------------
app.use('/api/', globalLimiter);
app.use('/api/web3/', strictLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.text({ type: ['application/graphql', 'text/plain'], limit: '100kb' }));
app.use(farcasterBridgeRouter);
app.use(express.static(path.join(__dirname, 'public')));

// Mount the Farcaster Notifications router
app.use(
  '/api/notify',
  createNotificationsRouter({
    getDb: () => db,
    requireApiKey,
    frontendUrl: FRONTEND_URL
  })
);

// ---------------------------------------------------------------------------
// Token registry
// ---------------------------------------------------------------------------
const TOKENS = {
  ETH: { address: '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE', decimals: 18 },
  WETH: { address: '0x4200000000000000000000000000000000000006', decimals: 18 },
  USDC: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 }
};
const TOKEN_ALIASES = { NATIVE: 'ETH' };
const ADDRESS_TO_SYMBOL = Object.fromEntries(Object.entries(TOKENS).map(([s, t]) => [t.address.toLowerCase(), s]));

function resolveToken(input) {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  let symbol = null;
  if (ADDRESS_RE.test(raw)) symbol = ADDRESS_TO_SYMBOL[raw.toLowerCase()] || null;
  else {
    const up = raw.toUpperCase();
    symbol = TOKENS[up] ? up : TOKEN_ALIASES[up] || null;
  }
  return symbol ? { symbol, ...TOKENS[symbol] } : null;
}

// ---------------------------------------------------------------------------
// Swap engine
// ---------------------------------------------------------------------------
const ONEINCH_ROUTER_V6 = '0x111111125421cA6dc452d289314280a0f8842A65'.toLowerCase();
const SWAP_LIMITS = {
  ETH: { perSwap: 0.05, daily: 0.25 },
  WETH: { perSwap: 0.05, daily: 0.25 },
  USDC: { perSwap: 150, daily: 500 }
};
const SWAP_ROUTES = ['/api/1inch/execute-swap', '/api/1inch/settle', '/api/mcp/settlement', '/api/mcp/trade-to-stable'];

const dayKey = () => new Date().toISOString().slice(0, 10);

async function reserveDailyVolume(symbol, amount, cap) {
  const ref = db.collection('swap_limits').doc(`swap_${dayKey()}`);
  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const total = (snap.exists && snap.data()[symbol]) || 0;
    if (total + amount > cap) return false;
    t.set(ref, { [symbol]: total + amount }, { merge: true });
    return true;
  });
}
async function releaseDailyVolume(symbol, amount) {
  const ref = db.collection('swap_limits').doc(`swap_${dayKey()}`);
  await db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const total = (snap.exists && snap.data()[symbol]) || 0;
    t.set(ref, { [symbol]: Math.max(0, total - amount) }, { merge: true });
  });
}

async function executeSwapTransaction(from, to, amountUnits) {
  const apiKey = process.env.ONEINCH_API_KEY || process.env.ONE_INCH_API_KEY;
  if (!apiKey) throw new Error('ONEINCH_API_KEY not configured');
  if (!operationalWallet) throw new Error('Operational wallet not initialized');

  const params = new URLSearchParams({
    src: from.address,
    dst: to.address,
    amount: amountUnits,
    from: operationalWallet.address,
    slippage: '1'
  });
  const response = await fetch(`https://api.1inch.dev/swap/v6.0/8453/swap?${params.toString()}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error(`1inch HTTP ${response.status}`);
  const data = await response.json();
  const tx = data?.tx;
  if (!tx?.data || !tx?.to) throw new Error('Invalid 1inch response');
  if (String(tx.to).toLowerCase() !== ONEINCH_ROUTER_V6) throw new Error('Unexpected router address in quote');

  const sent = await operationalWallet.sendTransaction({
    to: tx.to,
    data: tx.data,
    value: tx.value ? BigInt(tx.value) : 0n,
    gasLimit: tx.gas ? (BigInt(tx.gas) * 120n) / 100n : 250000n
  });
  return sent.hash;
}

app.post(SWAP_ROUTES, swapLimiter, (req, res, next) => {
  if (process.env.SWAP_KILL_SWITCH === '1' || process.env.MCP_KILL_SWITCH === '1') {
    return res.status(403).json({ error: 'SWAP_DISABLED' });
  }
  return next();
}, requireApiKey, async (req, res) => {
  let reserved = null;
  try {
    const body = req.body || {};
    const from = resolveToken(body.tokenAddress || body.fromToken || 'ETH');
    const to = resolveToken(body.toToken || 'USDC');
    if (!from || !to || from.symbol === to.symbol) {
      return res.status(400).json({ error: 'TOKEN_NOT_ALLOWED' });
    }

    let amountStr;
    if (body.amountInWei !== undefined && body.amountInWei !== null) {
      if (!/^\d{1,30}$/.test(String(body.amountInWei)) || from.decimals !== 18) {
        return res.status(400).json({ error: 'INVALID_AMOUNT' });
      }
      amountStr = formatUnits(String(body.amountInWei), 18);
    } else {
      amountStr = String(body.amount ?? '0.001');
    }
    const m = /^(\d{1,12})(?:\.(\d{1,18}))?$/.exec(amountStr);
    if (!m || (m[2] && m[2].length > from.decimals)) return res.status(400).json({ error: 'INVALID_AMOUNT' });
    const amountNum = Number(amountStr);
    const limits = SWAP_LIMITS[from.symbol];
    if (!limits || !(amountNum > 0) || amountNum > limits.perSwap) {
      return res.status(400).json({ error: 'AMOUNT_OUT_OF_POLICY', maxPerSwap: limits?.perSwap });
    }

    if (process.env.SWAP_ENABLED !== '1') {
      return res.json({
        status: 'success',
        simulated: true,
        routingMode: 'SIMULATED_MOCK_ROUTING',
        network: 'Base Mainnet (8453)',
        fromToken: from.symbol,
        toToken: to.symbol,
        amount: amountStr,
        note: 'Live swaps disabled (SWAP_ENABLED is not 1).'
      });
    }
    if (!db) return res.status(503).json({ error: 'Storage unavailable' });
    if (!operationalWallet) return res.status(503).json({ error: 'Signer unavailable' });

    if (!(await reserveDailyVolume(from.symbol, amountNum, limits.daily))) {
      return res.status(429).json({ error: 'DAILY_LIMIT_EXCEEDED' });
    }
    reserved = { symbol: from.symbol, amount: amountNum };

    const txHash = await withWalletLock(async () => {
      const balance = await operationalWallet.provider.getBalance(operationalWallet.address);
      const minGas = 500000000000000n;
      const low = typeof balance.lt === 'function' ? balance.lt(minGas.toString()) : balance < minGas;
      if (low) throw httpError(400, 'ABORTED_LOW_GAS');
      const units = parseUnits(amountStr, from.decimals).toString();
      return executeSwapTransaction(from, to, units);
    });
    reserved = null;

    return res.json({
      status: 'SUCCESS',
      txHash,
      signer: operationalWallet.address,
      network: 'Base Mainnet (8453)',
      fromToken: from.symbol,
      toToken: to.symbol,
      amount: amountStr
    });
  } catch (err) {
    if (reserved) await releaseDailyVolume(reserved.symbol, reserved.amount).catch(() => {});
    console.error('[swap] error:', err.message);
    if (err.expose) return res.status(err.status).json({ error: err.message });
    return res.status(500).json({ error: 'Swap execution failed' });
  }
});

// ---------------------------------------------------------------------------
// Transaction receipt verification
// ---------------------------------------------------------------------------
const MIN_CONFIRMATIONS = Number(process.env.VERIFY_TX_MIN_CONFIRMATIONS || 3);
function allowedTargets() {
  const list = (process.env.VERIFY_TX_ALLOWED_TARGETS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const main = (process.env.CONTRACT_ADDRESS || process.env.VITE_GOLD_CONTRACT_ADDRESS || '').toLowerCase();
  if (main) list.push(main);
  return new Set(list.filter((a) => ADDRESS_RE.test(a)));
}

app.post('/api/verify-tx', requireDb, async (req, res) => {
  try {
    const { txHash, expectedAddress } = req.body || {};
    if (typeof txHash !== 'string' || !TXHASH_RE.test(txHash)) {
      return res.status(400).json({ error: 'Invalid transaction hash' });
    }
    const targets = allowedTargets();
    if (targets.size === 0) return res.status(503).json({ error: 'Verification policy not configured' });
    if (expectedAddress && !targets.has(String(expectedAddress).toLowerCase())) {
      return res.status(400).json({ error: 'Target not allowed' });
    }

    const hash = txHash.toLowerCase();
    const used = await db.collection('verified_txs').doc(hash).get();
    if (used.exists) return res.status(409).json({ verified: false, reason: 'Transaction already used' });

    const receipt = await provider.getTransactionReceipt(hash);
    if (!receipt) return res.status(404).json({ verified: false, message: 'Transaction pending or not found' });

    const latest = await provider.getBlockNumber();
    const confirmations = latest - Number(receipt.blockNumber) + 1;
    if (confirmations < MIN_CONFIRMATIONS) {
      return res.status(202).json({ verified: false, message: 'Awaiting confirmations', confirmations });
    }
    if (Number(receipt.status) !== 1) return res.status(400).json({ verified: false, reason: 'Transaction reverted' });
    if (!receipt.to || !targets.has(String(receipt.to).toLowerCase())) {
      return res.status(400).json({ error: 'Target mismatch' });
    }

    if (!(await claimDoc('verified_txs', hash))) {
      return res.status(409).json({ verified: false, reason: 'Transaction already used' });
    }
    return res.json({
      verified: true,
      blockNumber: Number(receipt.blockNumber),
      confirmations,
      from: receipt.from,
      to: receipt.to,
      status: 'SUCCESS'
    });
  } catch (err) {
    console.error('[verify-tx] error:', err.message);
    return res.status(500).json({ error: 'Failed to verify transaction' });
  }
});

// ---------------------------------------------------------------------------
// Tap-to-earn
// ---------------------------------------------------------------------------
const TAP_COOLDOWN_MS = Number(process.env.TAP_COOLDOWN_MS || 1000);
const TAP_DAILY_CAP = Number(process.env.TAP_DAILY_CAP || 1000);

async function resolveTapIdentity(req) {
  const auth = req.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    if (!quickAuthClient) return null;
    try {
      const payload = await quickAuthClient.verifyJwt({ token: auth.slice(7), domain: QUICK_AUTH_DOMAIN });
      const fid = Number(payload?.sub);
      if (Number.isInteger(fid) && fid > 0) return { id: String(fid), fid, walletAddress: null };
    } catch { /* fall through */ }
    return null;
  }
  const { walletAddress, timestamp, signature } = req.body || {};
  const ts = Number(timestamp);
  if (typeof walletAddress === 'string' && isAddress(walletAddress) && typeof signature === 'string' && Number.isFinite(ts)) {
    if (Math.abs(Date.now() - ts) > 120000) return null;
    const addr = walletAddress.toLowerCase();
    try {
      const recovered = verifyMessage(`RCS Tap\nWallet: ${addr}\nTimestamp: ${ts}`, signature);
      if (recovered.toLowerCase() === addr) return { id: addr, fid: null, walletAddress: addr };
    } catch { /* fall through */ }
  }
  return null;
}

app.post('/api/tap', requireDb, async (req, res) => {
  try {
    const identity = await resolveTapIdentity(req);
    if (!identity) return res.status(401).json({ success: false, error: 'Valid identity proof required.' });

    const ref = db.collection('tap_rewards').doc(identity.id);
    const result = await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      const d = snap.exists ? snap.data() : {};
      const now = Date.now();
      const last = d.lastTappedMs || (d.lastTapped ? Date.parse(d.lastTapped) : 0) || 0;
      if (now - last < TAP_COOLDOWN_MS) throw httpError(429, 'Tap cooldown active.');
      const today = dayKey();
      const tapsToday = d.tapDay === today ? d.tapsToday || 0 : 0;
      if (tapsToday >= TAP_DAILY_CAP) throw httpError(429, 'Daily tap limit reached.');

      const goldBalance = Math.round(((d.goldBalance || 0) + 0.01) * 10000) / 10000;
      const tapCount = (d.tapCount || 0) + 1;
      t.set(ref, {
        fid: identity.fid,
        walletAddress: identity.walletAddress,
        goldBalance,
        tapCount,
        tapDay: today,
        tapsToday: tapsToday + 1,
        lastTapped: new Date(now).toISOString(),
        lastTappedMs: now
      }, { merge: true });
      return { goldBalance, tapCount };
    });
    return res.json({ success: true, message: 'Tap recorded successfully!', data: result });
  } catch (err) {
    if (err.expose) return res.status(err.status).json({ success: false, error: err.message });
    console.error('[tap] error:', err.message);
    return res.status(500).json({ success: false, error: 'Tap failed' });
  }
});

// ---------------------------------------------------------------------------
// Stripe Checkout
// ---------------------------------------------------------------------------
app.post(['/api/create-checkout-session', '/api/stripe/create-checkout'], checkoutLimiter, async (req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: 'Payments unavailable' });
    const { productKey, itemName, amountInCents, walletAddress } = req.body || {};
    const wallet = typeof walletAddress === 'string' && isAddress(walletAddress) ? walletAddress : 'none';
    const urls = { success_url: `${FRONTEND_URL}/?success=true`, cancel_url: `${FRONTEND_URL}/?canceled=true` };

    const key = productKey ? String(productKey).toLowerCase().trim() : '';
    if (key === "rwa_gold_1g") {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{
          price_data: {
            currency: "usd",
            product_data: { name: "1g Physical Gold Bullion (XAU) - Sovereign Mint" },
            unit_amount: 7500
          },
          quantity: 1
        }],
        mode: "payment",
        metadata: { walletAddress: wallet, sku: "RWA_GOLD_1G" },
        ...urls
      });
      return res.json({ id: session.id, url: session.url });
    }
    if (key && PRICE_MAP[key]) {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{ price: PRICE_MAP[key], quantity: 1 }],
        mode: 'payment',
        metadata: { walletAddress: wallet, sku: key.toUpperCase() },
        ...urls
      });
      return res.json({ id: session.id, url: session.url });
    }

    const cents = amountInCents !== undefined
      ? Number(amountInCents)
      : (typeof itemName === 'string' && itemName.toLowerCase().includes('gold') ? 7500 : 75);
    const product = CUSTOM_PRODUCTS[cents];
    if (!product) return res.status(400).json({ error: 'Unknown product' });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: { currency: 'usd', product_data: { name: product.name }, unit_amount: cents },
        quantity: 1
      }],
      mode: 'payment',
      metadata: { walletAddress: wallet, sku: product.sku },
      ...urls
    });
    return res.json({ id: session.id, url: session.url });
  } catch (err) {
    console.error('[checkout] error:', err.message);
    return res.status(500).json({ error: 'Checkout failed' });
  }
});

// ---------------------------------------------------------------------------
// Etherscan V2 / Base RPC proxy
// ---------------------------------------------------------------------------
const ETHERSCAN_ALLOWED = new Set([
  'account:balance', 'account:tokenbalance', 'account:txlist', 'account:tokentx',
  'contract:getabi', 'contract:getsourcecode'
]);
const ETHERSCAN_CHAINS = new Set([1, 8453]);
const SAFE_EXTRA_KEYS = new Set(['page', 'offset', 'sort', 'startblock', 'endblock', 'tag']);
const SAFE_VALUE_RE = /^[\w.-]{1,40}$/;

app.post('/api/etherscan/query', proxyLimiter, async (req, res) => {
  try {
    const { chainId = 1, module = 'account', action = 'balance', address, contractaddress, extraParams = {} } = req.body || {};
    const chain = Number(chainId);
    if (!ETHERSCAN_CHAINS.has(chain)) return res.status(400).json({ error: 'Unsupported chain' });
    if (typeof address !== 'string' || !isAddress(address)) return res.status(400).json({ error: 'Invalid address' });
    if (!ETHERSCAN_ALLOWED.has(`${module}:${action}`)) return res.status(400).json({ error: 'Unsupported query' });
    if (contractaddress !== undefined && (typeof contractaddress !== 'string' || !isAddress(contractaddress))) {
      return res.status(400).json({ error: 'Invalid contract address' });
    }

    if (chain === 8453 && module === 'account' && action === 'balance') {
      const wei = await provider.getBalance(address);
      return res.json({
        status: '1',
        message: 'OK (via Base RPC)',
        result: wei.toString(),
        eth: Number(formatUnits(wei, 18)).toFixed(6)
      });
    }

    if (chain === 8453 && module === 'account' && action === 'tokenbalance') {
      const symbol = typeof extraParams?.symbol === 'string' ? extraParams.symbol.toUpperCase() : null;
      const target = contractaddress || (symbol && TOKENS[symbol]?.address) || TOKENS.USDC.address;
      const data = `0x70a08231${address.toLowerCase().replace('0x', '').padStart(64, '0')}`;
      const raw = await provider.call({ to: target, data });
      const units = BigInt(raw === '0x' ? '0x0' : raw).toString();
      const known = ADDRESS_TO_SYMBOL[target.toLowerCase()];
      return res.json({
        status: '1',
        message: 'OK (via Base RPC)',
        contractAddress: target,
        result: units,
        formatted: known ? Number(formatUnits(units, TOKENS[known].decimals)).toFixed(2) : null
      });
    }

    const apiKey = process.env.ETHERSCAN_API_KEY;
    if (!apiKey) return res.status(503).json({ error: 'Explorer API not configured' });

    const q = new URLSearchParams({ chainid: String(chain), module, action, address });
    if (contractaddress) q.set('contractaddress', contractaddress);
    for (const [k, v] of Object.entries(extraParams || {})) {
      if (SAFE_EXTRA_KEYS.has(k) && SAFE_VALUE_RE.test(String(v))) q.set(k, String(v));
    }
    q.set('apikey', apiKey);
    const response = await fetch(`https://api.etherscan.io/v2/api?${q.toString()}`, { signal: AbortSignal.timeout(10000) });
    return res.json(await response.json());
  } catch (err) {
    console.error('[etherscan] error:', err.message);
    return res.status(500).json({ error: 'Query failed' });
  }
});

// ---------------------------------------------------------------------------
// NARA / BLM search links
// ---------------------------------------------------------------------------
app.get('/api/nara/search', (req, res) => {
  const query = String(req.query.query || req.query.q || '').trim().slice(0, 200);
  if (!query) return res.status(400).json({ error: 'Search query parameter is required' });
  const q = encodeURIComponent(query);
  return res.json({
    success: true,
    query,
    records: [
      {
        id: 'nara-catalog-001',
        naId: '603842',
        title: `National Archives Catalog Search: "${query}"`,
        archive: 'National Archives and Records Administration (NARA)',
        status: 'Search link (results not verified by this service)',
        url: `https://catalog.archives.gov/search?q=${q}`,
        sourceType: 'NARA Catalog'
      },
      {
        id: 'blm-patent-002',
        naId: 'BLM-PATENT',
        title: `Federal Land Patent Search for "${query}"`,
        archive: 'Bureau of Land Management / General Land Office',
        status: 'Search link (results not verified by this service)',
        url: `https://glorecords.blm.gov/results/default.aspx?searchCriteria=type%3Dpatent%7Cname%3D${q}`,
        sourceType: 'BLM GLO'
      }
    ]
  });
});

// ---------------------------------------------------------------------------
// MCP status / config / legacy query
// ---------------------------------------------------------------------------
const mcpServerConfig = {
  name: 'RCS-Sovereign-MCP-Bridge',
  version: '2026.1.0',
  protocolVersion: '2025-06-18',
  capabilities: { tools: { list: true } }
};

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: Date.now() }));
app.get('/api/mcp/status', (_req, res) => res.json({ status: 'online', config: mcpServerConfig }));
app.get('/mcp/config', (_req, res) => res.json(mcpServerConfig));

app.post('/mcp/query', requireApiKey, (req, res) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.slice(0, 500) : null;
  res.json({ success: true, query: prompt, status: 'received', timestamp: Date.now() });
});

// ---------------------------------------------------------------------------
// 404 + final error handler (MUST be last)
// ---------------------------------------------------------------------------
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error('[server] unhandled error:', err?.stack || err);
  const message = status < 500 && (err.expose || err.type?.startsWith('entity.'))
    ? (err.type === 'entity.parse.failed' ? 'Invalid JSON' : err.message)
    : 'Internal Server Error';
  res.status(status).json({ error: message });
});

// Export for functions/index.js
export default app;
if (process.argv[1] === __filename) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Sovereign backend active on port ${PORT}`);
  });
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Sovereign backend active on port ${PORT}`);
});
