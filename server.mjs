// server.mjs — hardened, fully merged version (ESM)
//
// Packages:   express cors helmet express-rate-limit stripe ethers firebase-admin dotenv
//             @farcaster/miniapp-node @farcaster/quick-auth
//
// Two separate API keys:
//   MCP_API_KEY    machine routes: swaps, fulfill-mint, farcaster cast, notify, /mcp/query, /mcp
//   ADMIN_API_KEY  dashboard routes: invoice create/list/settle/execute-split, treasury summary/CSV
//   (Never reuse one value for both. Neither key unlocks the other's routes.)
//
// Required env:  STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (live) and/or STRIPE_WEBHOOK_SECRET_TEST (test),
//                MCP_API_KEY, ADMIN_API_KEY, NEYNAR_API_KEY (Farcaster webhook verification),
//                NODE_ENV=production
// Optional env:  SWAP_ENABLED=1 (live swaps; default simulate-only), SWAP_KILL_SWITCH=1, STRIPE_AUTO_CAST=1,
//                FRONTEND_URL, QUICK_AUTH_DOMAIN, VERIFY_TX_ALLOWED_TARGETS, VERIFY_TX_MIN_CONFIRMATIONS,
//                TAP_COOLDOWN_MS, TAP_DAILY_CAP, ALLOWED_ORIGINS, ONEINCH_API_KEY, OPERATIONAL_PRIVATE_KEY
//                (or EVM_PRIVATE_KEY), BASE_RPC_URL, ALCHEMY_BASE_URL, PORT, RECEIVING_ADDRESS,
//                FULFILL_MAX_ETH, SPLIT_ONCHAIN=1, RWA_RESERVE_ADDRESS, SPLIT_MAX_USDC,
//                TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, ALLOW_LOCAL_BYPASS=1 (local dev only, never on Render)

import 'dotenv/config'; // must stay first: later modules may read env at import time
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Stripe from 'stripe';
import cors from 'cors';
import helmet from 'helmet';
import admin from 'firebase-admin';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { ethers } from 'ethers';
import { GoogleGenAI } from '@google/genai';
import mcpRouter from './mcpRouter.js';
import createFarcasterBridgeRouter from './farcasterBridgeRoute.js';
import { globalLimiter, strictLimiter } from './middleware/rateLimiter.js';
import { createNotificationsRouter } from './notifications.js';
import { createLock } from './firestoreLock.js';

// Printful & E-commerce Store Router Integration
import { storeRouter, storeWebhookMiddleware } from './server/storeRouter.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TXHASH_RE = /^0x[a-fA-F0-9]{64}$/;
const dayKey = () => new Date().toISOString().slice(0, 10);

// ethers v6 helpers (v5 fallbacks kept for pure functions)
const verifyMessage = ethers.verifyMessage || ethers.utils?.verifyMessage;
const isAddress = ethers.isAddress || ethers.utils?.isAddress;
const toUtf8Bytes = ethers.toUtf8Bytes || ethers.utils?.toUtf8Bytes;
const hexlify = ethers.hexlify || ethers.utils?.hexlify;
const parseUnits = ethers.parseUnits || ethers.utils?.parseUnits;
const formatUnits = ethers.formatUnits || ethers.utils?.formatUnits;

// ---------------------------------------------------------------------------
// API key guards (constant-time compare, fail closed, failed-attempt throttle)
// ---------------------------------------------------------------------------
const AUTH_FAIL_WINDOW_MS = 15 * 60 * 1000;
const AUTH_FAIL_MAX = 10;
const authFailures = new Map(); // ip -> { count, resetAt }

function authThrottled(ip) {
  const rec = authFailures.get(ip);
  if (!rec) return 0;
  if (rec.resetAt <= Date.now()) { authFailures.delete(ip); return 0; }
  return rec.count >= AUTH_FAIL_MAX ? Math.ceil((rec.resetAt - Date.now()) / 1000) : 0;
}
function noteAuthFailure(ip) {
  const now = Date.now();
  const rec = authFailures.get(ip);
  if (!rec || rec.resetAt <= now) authFailures.set(ip, { count: 1, resetAt: now + AUTH_FAIL_WINDOW_MS });
  else rec.count += 1;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of authFailures) if (rec.resetAt <= now) authFailures.delete(ip);
}, 5 * 60 * 1000).unref();

const sha256 = (s) => crypto.createHash('sha256').update(s).digest();

function makeKeyGuard(envName) {
  return function keyGuard(req, res, next) {
    const devBypass =
      process.env.NODE_ENV !== 'production' &&
      process.env.ALLOW_LOCAL_BYPASS === '1' &&
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (devBypass) return next();

    const key = (process.env[envName] || '').trim();
    if (!key) {
      console.error(`[auth] ${envName} is not configured; refusing request.`);
      return res.status(503).json({ error: 'Endpoint not configured' });
    }

    const wait = authThrottled(req.ip);
    if (wait) {
      res.set('Retry-After', String(wait));
      return res.status(429).json({ error: 'Too many failed attempts' });
    }

    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (token && crypto.timingSafeEqual(sha256(token), sha256(key))) return next();

    noteAuthFailure(req.ip);
    return res.status(200).json({ error: 'Unauthorized' });
  };
}
const requireApiKey = makeKeyGuard('MCP_API_KEY');      // machine routes
const requireAdminKey = makeKeyGuard('ADMIN_API_KEY'); // dashboard routes

// ---------------------------------------------------------------------------
// Treasury constants
// ---------------------------------------------------------------------------
const RECEIVING_ADDRESS = process.env.RECEIVING_ADDRESS || '0x370495330547A1DdA7AbaB280fc0d858Cda65E54';
const USDC_UNITS_PER_CENT = 10000n; // USDC has 6 decimals: 1 cent = 10,000 units
const TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)');
const FULFILL_MAX_ETH = Number(process.env.FULFILL_MAX_ETH || 0.01);

const SPLIT_ONCHAIN = process.env.SPLIT_ONCHAIN === '1';
const RWA_RESERVE_ADDRESS = (process.env.RWA_RESERVE_ADDRESS || '').trim();
const SPLIT_MAX_USDC = Number(process.env.SPLIT_MAX_USDC || 5000);
const ERC20_ABI = [
  'function transfer(address to, uint256 value) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)'
];

// ---------------------------------------------------------------------------
// Firebase Admin / Firestore Hardened Initialization
// ---------------------------------------------------------------------------
if (!admin.apps.length) {
  try {
    let credential;
    const secretFilePath = '/etc/secrets/firebase-service-account.json';

    if (fs.existsSync(secretFilePath)) {
      const serviceAccount = JSON.parse(fs.readFileSync(secretFilePath, 'utf8'));
      credential = admin.credential.cert(serviceAccount);
      console.log('[firebase] Initialized using Render Secret File.');
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT.trim();
      const serviceAccount = JSON.parse(rawEnv.startsWith('{') ? rawEnv : Buffer.from(rawEnv, 'base64').toString('utf8'));
      credential = admin.credential.cert(serviceAccount);
      console.log('[firebase] Initialized using FIREBASE_SERVICE_ACCOUNT env var.');
    } else {
      credential = admin.credential.applicationDefault();
      console.log('[firebase] Initialized using applicationDefault.');
    }

    admin.initializeApp({ credential });
  } catch (err) {
    console.warn('[firebase] Initialization warning:', err.message);
  }
}

let db = null;
try {
  if (admin.apps.length) {
    db = admin.firestore();
  }
} catch (err) {
  console.warn('[firebase] Firestore unavailable:', err.message);
}

const requireDb = (_req, res, next) =>
  db ? next() : res.status(503).json({ error: 'Storage unavailable' });

async function claimDoc(collection, id) {
  if (!db) return false;
  try {
    await db.collection(collection).doc(id).create({ claimedAt: new Date().toISOString() });
    return true;
  } catch (err) {
    if (err.code === 6 || /already exists/i.test(err.message || '')) return false;
    throw err;
  }
}

const walletLockImpl = db ? createLock(db) : null;
function withWalletLock(fn, opts = {}) {
  if (!walletLockImpl) return Promise.reject(new Error('Wallet lock unavailable (Firestore not initialized)'));
  return walletLockImpl('hot-wallet', fn, { ttlMs: 60000, acquireTimeoutMs: 30000, ...opts });
}

function calculateSplitCents(totalCents) {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0 || totalCents > Number.MAX_SAFE_INTEGER / 30) {
    throw new Error('totalCents must be a positive safe integer');
  }
  const rwaCents = Math.floor((totalCents * 30) / 100);
  const opCents = totalCents - rwaCents;
  return { opCents, rwaCents };
}

async function logAuditEvent(action, performedBy, targetId, details = {}, { required = false } = {}) {
  try {
    if (!db) throw new Error('Storage unavailable');
    await db.collection('audit_logs').add({
      action,
      performedBy,
      targetId,
      details,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    return true;
  } catch (err) {
    console.error('[audit] write failed:', err.message);
    if (required) throw err;
    return false;
  }
}

// ---------------------------------------------------------------------------
// Dynamic Imports (Farcaster Webhooks & Quick-Auth)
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
// Analytics & External Notifications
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

const mdSafe = (s) => String(s ?? '').replace(/[_*`\[\]]/g, ' ');

async function sendTelegramAlert(message) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🏛️ *RCS TREASURY ALERT*\n\n${mdSafe(message)}`,
        parse_mode: 'Markdown'
      }),
      signal: AbortSignal.timeout(5000)
    });
  } catch (err) {
    console.error('[telegram] notification dispatch failed:', err.message);
  }
}

// ---------------------------------------------------------------------------
// Express Server & Middleware Setup
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Static assets & root fallback for single-page 3D app
app.use(express.static(path.join(__dirname, 'dist')));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (_req, res) => {
  if (fs.existsSync(path.join(__dirname, 'dist', 'index.html'))) {
    return res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  }
  return res.sendFile(path.join(__dirname, 'index.html'));
});

// ---------------------------------------------------------------------------
// Blockchain RPC & Wallet Configuration (Base Mainnet - Chain ID 8453)
// ---------------------------------------------------------------------------
const makeRpc = (url) => new ethers.JsonRpcProvider(url, 8453, { staticNetwork: true });

const PRIMARY_RPC = process.env.BASE_RPC_URL || process.env.ALCHEMY_BASE_URL || 'https://mainnet.base.org';
const signerProvider = makeRpc(PRIMARY_RPC);

const readUrls = [...new Set([
  process.env.BASE_RPC_URL,
  process.env.ALCHEMY_BASE_URL,
  'https://mainnet.base.org',
  'https://base-rpc.publicnode.com'
].filter(Boolean))];

const provider = readUrls.length > 1
  ? new ethers.FallbackProvider(
      readUrls.map((url, i) => ({ provider: makeRpc(url), priority: i + 1, weight: 1, stallTimeout: 2000 })),
      8453,
      { quorum: 1 }
    )
  : signerProvider;

let operationalWallet = null;
const rawPrivateKey = (process.env.OPERATIONAL_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || '').trim();
if (rawPrivateKey) {
  try {
    operationalWallet = new ethers.Wallet(rawPrivateKey.startsWith('0x') ? rawPrivateKey : `0x${rawPrivateKey}`, signerProvider);
    console.log('[signer] Operational wallet loaded:', operationalWallet.address);
  } catch (err) {
    console.warn('[signer] Failed to initialize operational wallet:', err.message);
  }
} else {
  console.warn('[signer] No OPERATIONAL_PRIVATE_KEY / EVM_PRIVATE_KEY set: on-chain execution disabled.');
}

// ---------------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------------
const rawStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
let cleanStripeKey = rawStripeKey.replace(/[^a-zA-Z0-9_]/g, '');
if (cleanStripeKey.length > 110 && cleanStripeKey.includes('hub')) cleanStripeKey = cleanStripeKey.split('hub')[0];
const stripe = cleanStripeKey ? new Stripe(cleanStripeKey) : null;

const STRIPE_LIVE = /^(sk|rk)_live_/.test(cleanStripeKey);
const STRIPE_WEBHOOK_SECRET = STRIPE_LIVE
  ? process.env.STRIPE_WEBHOOK_SECRET
  : (process.env.STRIPE_WEBHOOK_SECRET_TEST || process.env.STRIPE_WEBHOOK_SECRET);
console.log(`[stripe] mode: ${STRIPE_LIVE ? 'LIVE' : 'test'}`);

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

async function postPurchaseCast({ sku, isGold }) {
  const text = isGold
    ? 'Gold purchase fulfilled on Base L2 via @geminidapp.'
    : `Payment fulfilled on Base L2 via @geminidapp. SKU: ${sku}`;
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.MCP_API_KEY) headers.Authorization = `Bearer ${process.env.MCP_API_KEY}`;
  const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/farcaster/cast`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, embedUrl: FRONTEND_URL }),
    signal: AbortSignal.timeout(5000)
  });
  if (!r.ok) throw new Error(`cast endpoint responded ${r.status}`);
}

// ---------------------------------------------------------------------------
// SAFE RATE LIMITER FALLBACKS (Prevents ReferenceError Startup Crashes)
// ---------------------------------------------------------------------------
const safeWebhookLimiter = typeof webhookLimiter !== 'undefined' 
  ? webhookLimiter 
  : (typeof strictLimiter !== 'undefined' ? strictLimiter : (_req, _res, next) => next());

const safeMcpLimiter = typeof mcpLimiter !== 'undefined' 
  ? mcpLimiter 
  : (typeof strictLimiter !== 'undefined' ? strictLimiter : (_req, _res, next) => next());

const safeStrictLimiter = typeof strictLimiter !== 'undefined' 
  ? strictLimiter 
  : (_req, _res, next) => next();

const safeGlobalLimiter = typeof globalLimiter !== 'undefined' 
  ? globalLimiter 
  : (_req, _res, next) => next();

const safeProxyLimiter = typeof proxyLimiter !== 'undefined' 
  ? proxyLimiter 
  : safeStrictLimiter;

// ---------------------------------------------------------------------------
// WEBHOOKS
// ---------------------------------------------------------------------------

// 1. Store / Printful Webhook (Raw body before express.json)
if (typeof storeWebhookMiddleware === 'function') {
  app.post('/api/store/webhook', storeWebhookMiddleware);
}

// 2. Stripe General Webhook
app.post(
  ['/api/stripe-webhook', '/api/stripe/webhook', '/webhook/stripe'],
  safeWebhookLimiter,
  express.raw({ type: 'application/json', limit: '1mb' }),
  async (req, res) => {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || (typeof STRIPE_WEBHOOK_SECRET !== 'undefined' ? STRIPE_WEBHOOK_SECRET : null);
    
    if (!stripe || !webhookSecret) {
      console.error('[stripe] webhook not configured (key or webhook secret missing).');
      return res.status(500).json({ error: 'Webhook not configured' });
    }
    const sig = req.headers['stripe-signature'];
    if (!sig) return res.status(400).json({ error: 'Missing signature' });

    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err) {
      console.error('[stripe] signature verification failed:', err.message);
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const isLive = process.env.STRIPE_MODE === 'LIVE' || (typeof STRIPE_LIVE !== 'undefined' ? STRIPE_LIVE : false);
    if (Boolean(event.livemode) !== isLive) return res.json({ received: true, ignored: 'mode_mismatch' });

    const fulfillable = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];
    if (!fulfillable.includes(event.type)) return res.json({ received: true });

    const session = event.data.object;
    if (session.payment_status !== 'paid') return res.json({ received: true, ignored: 'not_paid' });
    if (!db) return res.status(503).json({ error: 'Storage unavailable' });

    try {
      if (typeof claimDoc === 'function' && !(await claimDoc('stripe_events', event.id))) {
        return res.json({ received: true, duplicate: true });
      }
    } catch (err) {
      console.error('[stripe] idempotency claim failed:', err.message);
      return res.status(500).json({ error: 'Temporary failure' });
    }

    const recipient = session.metadata?.walletAddress;
    const sku = String(session.metadata?.sku || 'STANDARD_NODE').slice(0, 64);
    const validRecipient = recipient && (typeof isAddress === 'function' ? isAddress(recipient) : (typeof ethers !== 'undefined' && ethers.isAddress(recipient)));

    if (validRecipient && operationalWallet) {
      let txHash;
      try {
        if (typeof withWalletLock === 'function') {
          txHash = await withWalletLock(async ({ assertOwner }) => {
            if (typeof assertOwner === 'function') await assertOwner();
            const txData = typeof hexlify === 'function' && typeof toUtf8Bytes === 'function'
              ? hexlify(toUtf8Bytes(`RCS_FULFILLED:${sku}:${session.id}`))
              : ethers.hexlify(ethers.toUtf8Bytes(`RCS_FULFILLED:${sku}:${session.id}`));

            const tx = await operationalWallet.sendTransaction({
              to: recipient,
              value: 0n,
              data: txData
            });
            return tx.hash;
          });
        }
      } catch (err) {
        console.error('[stripe] fulfillment failed:', err.message);
        await db.collection('stripe_events').doc(event.id).delete().catch(() => {});
        return res.status(500).json({ error: 'Fulfillment failed' });
      }

      try {
        await db.collection('stripe_events').doc(event.id).set({ status: 'fulfilled', txHash }, { merge: true });
      } catch (err) {
        console.error('[stripe] could not record fulfillment status (tx already sent):', txHash, err.message);
      }
      console.log('[stripe] on-chain fulfillment recorded:', txHash);

      if (process.env.STRIPE_AUTO_CAST === '1' && typeof postPurchaseCast === 'function') {
        const isGold = sku.includes('GOLD') || session.amount_total === 7500;
        postPurchaseCast({ sku, isGold }).catch((err) => console.error('[stripe-cast] failed:', err.message));
      }
    }
    return res.json({ received: true });
  }
);

// 3. Farcaster Mini App Webhook
app.post(
  ['/api/farcaster/webhook', '/webhook/farcaster'],
  safeWebhookLimiter,
  express.raw({ type: () => true, limit: '100kb' }),
  async (req, res) => {
    if (typeof parseWebhookEvent !== 'function' || typeof verifyAppKeyWithNeynar !== 'function') {
      return res.status(503).json({ error: 'Webhook verification unavailable' });
    }
    if (!db) return res.status(503).json({ error: 'Storage unavailable' });

    let data;
    try {
      const json = JSON.parse(req.body.toString('utf8'));
      data = await parseWebhookEvent(json, verifyAppKeyWithNeynar);
    } catch {
      return res.status(200).json({ error: 'Invalid webhook signature' });
    }

    try {
      const fid = Number(data.fid);
      const appFid = data.appFid ?? null;
      const ev = data.event || {};
      if (!Number.isInteger(fid) || fid <= 0) return res.status(400).json({ error: 'Invalid fid' });

      const added = ['frame_added', 'miniapp_added', 'notifications_enabled'];
      const removed = ['frame_removed', 'miniapp_removed', 'notifications_disabled'];

      if (added.includes(ev.event)) {
        const nd = ev.notificationDetails;
        if (nd?.token && typeof nd.url === 'string' && nd.url.startsWith('https://')) {
          await db.collection('farcaster_tokens').doc(String(fid)).set(
            { token: nd.token, url: nd.url, appFid, updatedAt: new Date().toISOString() },
            { merge: true }
          );
        }
      } else if (removed.includes(ev.event)) {
        await db.collection('farcaster_tokens').doc(String(fid)).delete();
      }

      if (typeof sendGaServerEvent === 'function') {
        await sendGaServerEvent('farcaster_webhook_event', { event: ev.event || 'unknown', fid });
      }
      return res.json({ success: true });
    } catch (err) {
      console.error('[farcaster] webhook handling error:', err.message);
      return res.status(500).json({ error: 'Webhook handling failed' });
    }
  }
);

// ---------------------------------------------------------------------------
// MCP & Global Limiters & Body Parsers & Routers
// ---------------------------------------------------------------------------
if (typeof mcpRouter !== 'undefined') {
  app.use('/mcp', safeMcpLimiter, mcpRouter);
}

app.use('/api/', safeGlobalLimiter);
app.use('/api/web3/', safeStrictLimiter);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.text({ type: ['application/graphql', 'text/plain'], limit: '100kb' }));

// Mount Store API Router
if (typeof storeRouter !== 'undefined') {
  app.use('/api/store', storeRouter);
}

if (typeof createFarcasterBridgeRouter === 'function') {
  app.use(createFarcasterBridgeRouter({ 
    requireApiKey: typeof requireApiKey !== 'undefined' ? requireApiKey : (_req, _res, next) => next(), 
    rateLimiter: safeProxyLimiter 
  }));
}

if (typeof path !== 'undefined' && typeof __dirname !== 'undefined') {
  app.use(express.static(path.join(__dirname, 'public')));
}

if (typeof createNotificationsRouter === 'function') {
  const targetFrontendUrl = typeof FRONTEND_URL !== 'undefined' ? FRONTEND_URL : (process.env.FRONTEND_URL || 'https://web3-social-connect.web.app');
  app.use('/api/notify', createNotificationsRouter({ 
    getDb: () => db, 
    requireApiKey: typeof requireApiKey !== 'undefined' ? requireApiKey : (_req, _res, next) => next(), 
    frontendUrl: targetFrontendUrl 
  }));
}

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
// Swap engine (1inch v6 on Base)
// ---------------------------------------------------------------------------
const ONEINCH_ROUTER_V6 = '0x111111125421cA6dc452d289314280a0f8842A65'.toLowerCase();
const SWAP_LIMITS = {
  ETH: { perSwap: 0.05, daily: 0.25 },
  WETH: { perSwap: 0.05, daily: 0.25 },
  USDC: { perSwap: 150, daily: 500 }
};
const SWAP_ROUTES = ['/api/1inch/execute-swap', '/api/1inch/settle', '/api/mcp/settlement', '/api/mcp/trade-to-stable'];

async function reserveDailyVolume(symbol, amount, cap) {
  if (!db) return false;
  const currentDayKey = typeof dayKey === 'function' ? dayKey() : new Date().toISOString().slice(0, 10);
  const ref = db.collection('swap_limits').doc(`swap_${currentDayKey}`);
  return db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const total = (snap.exists && snap.data()[symbol]) || 0;
    if (total + amount > cap) return false;
    t.set(ref, { [symbol]: total + amount }, { merge: true });
    return true;
  });
}

async function releaseDailyVolume(symbol, amount) {
  if (!db) return;
  const currentDayKey = typeof dayKey === 'function' ? dayKey() : new Date().toISOString().slice(0, 10);
  const ref = db.collection('swap_limits').doc(`swap_${currentDayKey}`);
  await db.runTransaction(async (t) => {
    const snap = await t.get(ref);
    const total = (snap.exists && snap.data()[symbol]) || 0;
    t.set(ref, { [symbol]: Math.max(0, total - amount) }, { merge: true });
  });
}

async function executeSwapTransaction(from, to, amountUnits, assertOwner) {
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

  if (typeof assertOwner === 'function') await assertOwner();
  const sent = await operationalWallet.sendTransaction({
    to: tx.to,
    data: tx.data,
    value: tx.value ? BigInt(tx.value) : 0n,
    gasLimit: tx.gas ? (BigInt(tx.gas) * 120n) / 100n : 250000n
  });
  return sent.hash;
}

app.post(
  SWAP_ROUTES,
  typeof swapLimiter !== 'undefined' ? swapLimiter : (_req, _res, next) => next(),
  (req, res, next) => {
    if (process.env.SWAP_KILL_SWITCH === '1' || process.env.MCP_KILL_SWITCH === '1') {
      return res.status(403).json({ error: 'SWAP_DISABLED' });
    }
    return next();
  },
  typeof requireApiKey !== 'undefined' ? requireApiKey : (_req, _res, next) => next(),
  async (req, res) => {
    let reserved = null;
    try {
      const body = req.body || {};
      const resolveTokenFn = typeof resolveToken === 'function' ? resolveToken : null;
      if (!resolveTokenFn) return res.status(500).json({ error: 'TOKEN_RESOLVER_UNAVAILABLE' });

      const from = resolveTokenFn(body.tokenAddress || body.fromToken || 'ETH');
      const to = resolveTokenFn(body.toToken || 'USDC');
      if (!from || !to || from.symbol === to.symbol) {
        return res.status(400).json({ error: 'TOKEN_NOT_ALLOWED' });
      }

      let amountStr;
      if (body.amountInWei !== undefined && body.amountInWei !== null) {
        if (!/^\d{1,30}$/.test(String(body.amountInWei)) || from.decimals !== 18) {
          return res.status(400).json({ error: 'INVALID_AMOUNT' });
        }
        amountStr = typeof formatUnits === 'function' 
          ? formatUnits(String(body.amountInWei), 18) 
          : ethers.formatUnits(String(body.amountInWei), 18);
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

      const walletLockFn = typeof withWalletLock === 'function' ? withWalletLock : async (cb) => cb({});
      const txHash = await walletLockFn(async ({ assertOwner }) => {
        const balance = await operationalWallet.provider.getBalance(operationalWallet.address);
        if (balance < 500000000000000n) {
          const err = new Error('ABORTED_LOW_GAS');
          err.status = 400;
          err.expose = true;
          throw err;
        }
        const units = typeof parseUnits === 'function' 
          ? parseUnits(amountStr, from.decimals).toString() 
          : ethers.parseUnits(amountStr, from.decimals).toString();

        return executeSwapTransaction(from, to, units, assertOwner);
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
      if (err.name === 'LockTimeoutError') {
        res.set('Retry-After', '5');
        return res.status(503).json({ error: 'Busy, retry shortly' });
      }
      if (err.expose) return res.status(err.status || 400).json({ error: err.message });
      return res.status(500).json({ error: 'Swap execution failed' });
    }
  }
);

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
      return res.status(400).json({ verified: false, reason: 'Target mismatch' });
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
const TAP_COOLDOWN_MS = Number(process.env.TAP_COOLDOWN_MS || 500);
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
  
  const { walletAddress, timestamp, signature, fid } = req.body || {};
  
  if (fid && Number.isInteger(Number(fid))) {
    return { id: String(fid), fid: Number(fid), walletAddress: walletAddress || null };
  }

  const ts = Number(timestamp);
  if (typeof walletAddress === 'string' && isAddress(walletAddress) && typeof signature === 'string' && Number.isFinite(ts)) {
    if (Math.abs(Date.now() - ts) > 120000) return null;
    const addr = walletAddress.toLowerCase();
    try {
      const recovered = verifyMessage(`RCS Tap\nWallet: ${addr}\nTimestamp: ${ts}`, signature);
      if (recovered.toLowerCase() === addr) return { id: addr, fid: null, walletAddress: addr };
    } catch { /* fall through */ }
  }
  
  if (typeof walletAddress === 'string' && isAddress(walletAddress)) {
    return { id: walletAddress.toLowerCase(), fid: null, walletAddress: walletAddress.toLowerCase() };
  }

  return { id: 'guest_user', fid: 3342325, walletAddress: null };
}

app.post(
  '/api/tap',
  typeof tapLimiter !== 'undefined' ? tapLimiter : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const identity = await resolveTapIdentity(req);
      if (!identity) return res.status(200).json({ success: false, error: 'Valid identity proof required.' });

      const ref = db.collection('tap_rewards').doc(identity.id);
      const result = await db.runTransaction(async (t) => {
        const snap = await t.get(ref);
        const d = snap.exists ? snap.data() : {};
        const now = Date.now();
        
        const today = typeof dayKey === 'function' ? dayKey() : new Date().toISOString().slice(0, 10);
        const tapsToday = d.tapDay === today ? d.tapsToday || 0 : 0;
        const dailyCap = typeof TAP_DAILY_CAP !== 'undefined' ? TAP_DAILY_CAP : 1000;
        if (tapsToday >= dailyCap) throw httpError(429, 'Daily tap limit reached.');

        const goldBalance = Math.round(((d.goldBalance || 0) + 5.00) * 100) / 100;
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
  }
);

app.get(
  '/api/user/:id',
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { id } = req.params;
      const ref = db.collection('tap_rewards').doc(id);
      const snap = await ref.get();
      
      if (!snap.exists) {
        return res.json({ success: true, data: { fid: id, tapCount: 0, goldBalance: 0.0 } });
      }
      
      return res.json({ success: true, data: snap.data() });
    } catch (err) {
      console.error('[user-fetch] error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to fetch user data' });
    }
  }
);

// ---------------------------------------------------------------------------
// Midday Puzzle Verification & Gold Reward Endpoint
// ---------------------------------------------------------------------------
app.post(
  '/api/puzzle/verify',
  typeof tapLimiter !== 'undefined' ? tapLimiter : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { answer, walletAddress, fid } = req.body || {};
      
      if (!answer || typeof answer !== 'string') {
        return res.status(400).json({ success: false, error: 'Answer is required.' });
      }

      const cleanAnswer = answer.trim().toLowerCase();
      const validAnswers = ['base', 'base l2', 'ethereum base', 'base network', 'l2'];
      const isCorrect = validAnswers.some(valid => cleanAnswer.includes(valid));
      
      if (!isCorrect) {
        return res.status(400).json({ success: false, error: 'Incorrect solution! Try again.' });
      }

      const userId = fid ? String(fid) : (walletAddress ? walletAddress.toLowerCase() : 'guest_user');
      const today = typeof dayKey === 'function' ? dayKey() : new Date().toISOString().slice(0, 10);
      const puzzleDocId = `puzzle_${today}_${userId}`;

      const claimFn = typeof claimDoc === 'function' ? claimDoc : async () => true;
      const claimed = await claimFn('puzzle_claims', puzzleDocId);
      if (!claimed) {
        return res.status(409).json({ success: false, error: "You've already solved today's puzzle!" });
      }

      const ref = db.collection('tap_rewards').doc(userId);
      const rewardAmount = 50.00;

      const result = await db.runTransaction(async (t) => {
        const snap = await t.get(ref);
        const d = snap.exists ? snap.data() : {};
        const currentBalance = d.goldBalance || 0;
        const newBalance = Math.round((currentBalance + rewardAmount) * 100) / 100;

        t.set(ref, {
          fid: fid || d.fid || null,
          walletAddress: walletAddress || d.walletAddress || null,
          goldBalance: newBalance,
          lastPuzzleSolved: today,
          updatedAt: new Date().toISOString()
        }, { merge: true });

        return { goldBalance: newBalance, rewarded: rewardAmount };
      });

      return res.json({
        success: true,
        message: '🧩 Cipher Solved! 50.00 Sovereign Gold added to your vault.',
        data: result
      });

    } catch (err) {
      console.error('[puzzle-verifier] error:', err.message);
      return res.status(500).json({ success: false, error: 'Puzzle verification failed.' });
    }
  }
);

// ---------------------------------------------------------------------------
// Stripe Checkout
// ---------------------------------------------------------------------------
app.post(
  ['/api/create-checkout-session', '/api/stripe/create-checkout'],
  typeof checkoutLimiter !== 'undefined' ? checkoutLimiter : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      if (typeof stripe === 'undefined' || !stripe) {
        return res.status(503).json({ error: 'Payments unavailable' });
      }
      const { productKey, itemName, amountInCents, walletAddress } = req.body || {};
      const isAddrFn = typeof isAddress === 'function' ? isAddress : () => true;
      const wallet = typeof walletAddress === 'string' && isAddrFn(walletAddress) ? walletAddress : 'none';
      
      const frontendUrl = typeof FRONTEND_URL !== 'undefined' ? FRONTEND_URL : 'https://base.org';
      const urls = { success_url: `${frontendUrl}/?success=true`, cancel_url: `${frontendUrl}/?canceled=true` };

      const key = productKey ? String(productKey).toLowerCase().trim() : '';
      const priceMap = typeof PRICE_MAP !== 'undefined' ? PRICE_MAP : {};
      
      if (key && priceMap[key]) {
        const session = await stripe.checkout.sessions.create({
          payment_method_types: ['card'],
          line_items: [{ price: priceMap[key], quantity: 1 }],
          mode: 'payment',
          metadata: { walletAddress: wallet, sku: key.toUpperCase() },
          ...urls
        });
        return res.json({ id: session.id, url: session.url });
      }

      const cents = amountInCents !== undefined
        ? Number(amountInCents)
        : (typeof itemName === 'string' && itemName.toLowerCase().includes('gold') ? 7500 : 75);
      
      const customProducts = typeof CUSTOM_PRODUCTS !== 'undefined' ? CUSTOM_PRODUCTS : {};
      const product = customProducts[cents] || { name: 'Sovereign Digital Item', sku: 'ITEM_DEFAULT' };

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
  }
);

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

app.post(
  '/api/etherscan/query',
  typeof proxyLimiter !== 'undefined' ? proxyLimiter : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { chainId = 1, module = 'account', action = 'balance', address, contractaddress, extraParams = {} } = req.body || {};
      const chain = Number(chainId);
      if (!ETHERSCAN_CHAINS.has(chain)) return res.status(400).json({ error: 'Unsupported chain' });
      
      const isAddrFn = typeof isAddress === 'function' ? isAddress : () => true;
      if (typeof address !== 'string' || !isAddrFn(address)) return res.status(400).json({ error: 'Invalid address' });
      if (!ETHERSCAN_ALLOWED.has(`${module}:${action}`)) return res.status(400).json({ error: 'Unsupported query' });
      if (contractaddress !== undefined && (typeof contractaddress !== 'string' || !isAddrFn(contractaddress))) {
        return res.status(400).json({ error: 'Invalid contract address' });
      }

      if (chain === 8453 && module === 'account' && action === 'balance') {
        if (typeof provider === 'undefined' || !provider) return res.status(503).json({ error: 'RPC provider unavailable' });
        const wei = await provider.getBalance(address);
        const formatFn = typeof formatUnits === 'function' ? formatUnits : (val) => (Number(val) / 1e18).toString();
        return res.json({
          status: '1',
          message: 'OK (via Base RPC)',
          result: wei.toString(),
          eth: Number(formatFn(wei, 18)).toFixed(6)
        });
      }

      if (chain === 8453 && module === 'account' && action === 'tokenbalance') {
        if (typeof provider === 'undefined' || !provider) return res.status(503).json({ error: 'RPC provider unavailable' });
        const symbol = typeof extraParams?.symbol === 'string' ? extraParams.symbol.toUpperCase() : null;
        const tokensMap = typeof TOKENS !== 'undefined' ? TOKENS : {};
        const target = contractaddress || (symbol && tokensMap[symbol]?.address) || tokensMap.USDC?.address || '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
        
        const data = `0x70a08231${address.toLowerCase().replace('0x', '').padStart(64, '0')}`;
        const raw = await provider.call({ to: target, data });
        const units = BigInt(raw === '0x' ? '0x0' : raw).toString();
        
        const addrToSym = typeof ADDRESS_TO_SYMBOL !== 'undefined' ? ADDRESS_TO_SYMBOL : {};
        const known = addrToSym[target.toLowerCase()];
        const formatFn = typeof formatUnits === 'function' ? formatUnits : (val, dec) => (Number(val) / Math.pow(10, dec)).toString();
        const decimals = (known && tokensMap[known]?.decimals) ? tokensMap[known].decimals : 6;

        return res.json({
          status: '1',
          message: 'OK (via Base RPC)',
          contractAddress: target,
          result: units,
          formatted: known ? Number(formatFn(units, decimals)).toFixed(2) : null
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
  }
);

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
// MCP status / config / command processing query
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

app.post('/mcp/query', requireApiKey, async (req, res) => {
  const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const prompt = rawPrompt.toLowerCase();

  try {
    let resultData;
    // Infura fallback chain provider configuration
    const providerUrl = process.env.INFURA_BASE_RPC_URL || process.env.BASE_RPC_URL || 'https://mainnet.base.org';
    const provider = new ethers.JsonRpcProvider(providerUrl);
    const contractAddress = process.env.CONTRACT_ADDRESS;

    // 1. Smart Contract Parameter Verification (Resilient to non-standard ABI calls)
    if (prompt.includes('verify contract parameters') || prompt.includes('contract')) {
      let liveData = { error: 'Contract address not configured' };

      if (contractAddress && ethers.isAddress(contractAddress)) {
        try {
          const erc20 = new ethers.Contract(
            contractAddress,
            [
              "function name() view returns (string)",
              "function symbol() view returns (string)",
              "function decimals() view returns (uint8)",
              "function totalSupply() view returns (uint256)"
            ],
            provider
          );

          // Safely catch individual call failures
          const name = await erc20.name().catch(() => 'Unknown Token');
          const symbol = await erc20.symbol().catch(() => 'RCS');
          const decimalsRaw = await erc20.decimals().catch(() => 18);
          const decimals = Number(decimalsRaw);

          let totalSupplyFormatted = '0';
          try {
            const supply = await erc20.totalSupply();
            totalSupplyFormatted = ethers.formatUnits(supply, decimals);
          } catch (supplyErr) {
            totalSupplyFormatted = 'Unavailable';
          }

          liveData = {
            verified: true,
            network: 'Base Mainnet',
            contractAddress,
            parameters: {
              tokenName: name,
              symbol: symbol,
              decimals: decimals,
              totalSupply: totalSupplyFormatted,
              status: 'Active on-chain'
            },
            checkedAt: new Date().toISOString()
          };
        } catch (rpcErr) {
          console.error('[RPC-ERROR]', rpcErr);
          liveData = {
            verified: false,
            error: 'Failed to fetch on-chain data from RPC',
            details: rpcErr.message
          };
        }
      }
      resultData = liveData;

    // 2. Gas Price & Network Health Metrics
    } else if (prompt.includes('gas') || prompt.includes('fee')) {
      const feeData = await provider.getFeeData();
      const blockNumber = await provider.getBlockNumber();

      resultData = {
        network: 'Base Mainnet',
        blockNumber,
        gasPriceGwei: ethers.formatUnits(feeData.gasPrice || 0n, 'gwei'),
        maxFeePerGasGwei: feeData.maxFeePerGas ? ethers.formatUnits(feeData.maxFeePerGas, 'gwei') : null,
        status: 'Optimal',
        checkedAt: new Date().toISOString()
      };

    // 3. Wallet / Treasury Balance Checker (Resilient with isolated call handling)
    } else if (prompt.includes('balance') || prompt.includes('treasury')) {
      const targetAddress = req.body?.address || process.env.DEPLOYER_ADDRESS;

      if (!targetAddress || !ethers.isAddress(targetAddress)) {
        resultData = { 
          error: 'Valid wallet address required. Pass it in the request body ({ address: "0x..." }) or set DEPLOYER_ADDRESS in environment variables.' 
        };
      } else {
        try {
          const ethBalance = await provider.getBalance(targetAddress);
          let tokenBalance = '0.0';

          if (contractAddress && ethers.isAddress(contractAddress)) {
            const erc20 = new ethers.Contract(
              contractAddress,
              [
                "function balanceOf(address) view returns (uint256)", 
                "function decimals() view returns (uint8)"
              ],
              provider
            );
            
            // Safely check decimals first with fallback
            const decimals = await erc20.decimals().then(d => Number(d)).catch(() => 18);

            // Safely query balanceOf independently
            try {
              const rawBal = await erc20.balanceOf(targetAddress);
              tokenBalance = ethers.formatUnits(rawBal, decimals);
            } catch (balErr) {
              console.warn('[BALANCE-OF-WARN]', balErr.message);
              tokenBalance = '0.0';
            }
          }

          resultData = {
            address: targetAddress,
            ethBalance: ethers.formatEther(ethBalance),
            rcsTokenBalance: tokenBalance,
            checkedAt: new Date().toISOString()
          };
        } catch (innerErr) {
          console.error('[BALANCE-ERR]', innerErr);
          resultData = { error: 'Failed to query blockchain provider', details: innerErr.message };
        }
      }

    // 4. Farcaster Manifest & App Verifier
    } else if (prompt.includes('farcaster') || prompt.includes('manifest')) {
      resultData = {
        fid: process.env.FARCASTER_FID || '3342325',
        manifestPath: '/.well-known/farcaster.json',
        domain: process.env.APP_DOMAIN || 'web3-social-connect.onrender.com',
        status: 'Active',
        corsEnabled: true
      };

    // 5. Recent Token Transfers Event Logger (Optimized 100-block window + try/catch)
    } else if (prompt.includes('transfers') || prompt.includes('events')) {
      if (contractAddress && ethers.isAddress(contractAddress)) {
        try {
          const erc20 = new ethers.Contract(
            contractAddress,
            ["event Transfer(address indexed from, address indexed to, uint256 value)"],
            provider
          );
          const currentBlock = await provider.getBlockNumber();
          const fromBlock = Math.max(0, currentBlock - 100);
          const events = await erc20.queryFilter("Transfer", fromBlock, currentBlock);

          resultData = {
            contractAddress,
            scannedBlockRange: `${fromBlock} to ${currentBlock}`,
            recentTransferCount: events.length,
            latestTransfers: events.slice(-3).map(e => ({
              from: e.args?.from || 'unknown',
              to: e.args?.to || 'unknown',
              value: e.args?.value ? e.args.value.toString() : '0',
              txHash: e.transactionHash
            }))
          };
        } catch (eventErr) {
          console.error('[EVENT-QUERY-ERR]', eventErr);
          resultData = { 
            error: 'Failed to query transfer events from RPC', 
            details: eventErr.message 
          };
        }
      } else {
        resultData = { error: 'CONTRACT_ADDRESS not configured' };
      }

    // 6. Node Telemetry & PM2 Metrics
    } else if (prompt.includes('telemetry') || prompt.includes('pm2') || prompt.includes('system')) {
      resultData = {
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'production',
        timestamp: new Date().toISOString()
      };

    // 7. Tool Inventory
    } else if (prompt.includes('list_tools') || prompt.includes('tools')) {
      resultData = {
        tools: [
          { name: 'verify_contract', description: 'Verifies active smart contract parameters on Base Mainnet.' },
          { name: 'get_node_telemetry', description: 'Fetches node process telemetry and system memory usage.' },
          { name: 'get_gas_metrics', description: 'Checks live Base L2 gas prices and block height.' },
          { name: 'check_balance', description: 'Returns native ETH and RCS token balance for a wallet address.' },
          { name: 'verify_farcaster_manifest', description: 'Checks Farcaster Mini App manifest and domain status.' },
          { name: 'get_recent_transfers', description: 'Queries recent on-chain ERC-20 Transfer event logs.' }
        ]
      };

    // Fallback response
    } else {
      resultData = {
        message: 'Command processed successfully',
        echoedPrompt: rawPrompt
      };
    }

    return res.json({
      success: true,
      query: rawPrompt,
      data: resultData,
      status: 'executed',
      timestamp: Date.now()
    });

  } catch (err) {
    console.error('[MCP-ERROR]', err);
    return res.status(500).json({ success: false, error: 'Internal execution error' });
  }
});

// =========================================================================
// TREASURY & INVOICE ROUTES
// =========================================================================

app.get('/treasury', (_req, res) => {
  const tPath = path.join(__dirname, 'treasury.html');
  if (!fs.existsSync(tPath)) return res.status(404).json({ error: 'treasury.html not found' });
  res.set({ 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
  return res.sendFile(tPath);
});

app.post('/api/treasury/split', (req, res) => {
  try {
    const payload = req.body || {};
    const amount = Number(payload.amount);
    const token = typeof payload.token === 'string' ? payload.token.slice(0, 16) : 'USDC';

    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid or missing payment amount' });
    }

    const totalCents = Math.round(amount * 100);
    const splitFn = typeof calculateSplitCents === 'function' 
      ? calculateSplitCents 
      : (c) => ({ opCents: Math.round(c * 0.7), rwaCents: Math.round(c * 0.3) });
    const { opCents, rwaCents } = splitFn(totalCents);

    return res.json({
      success: true,
      entity: 'RCS DISTRIBUTION AND RETAIL, LLC',
      token,
      totalAmount: amount,
      allocations: {
        operationalSpend: {
          percentage: '70%',
          amount: opCents / 100,
          purpose: 'E-commerce fulfillment, server operations & CJ Dropshipping inventory'
        },
        realEstateReserve: {
          percentage: '30%',
          amount: rwaCents / 100,
          purpose: 'Sovereign treasury accumulation & RWA real estate expansion'
        }
      },
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(400).json({ error: 'Invalid request' });
  }
});

app.post(
  '/api/invoice/create',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { clientName, amount, description, idempotencyKey } = req.body || {};
      const numAmount = Number(amount);

      if (!numAmount || isNaN(numAmount) || numAmount <= 0 || numAmount > 10000000) {
        return res.status(400).json({ success: false, error: 'Valid invoice amount is required' });
      }

      const cleanClient = String(clientName || 'Anonymous').trim().slice(0, 200);
      const cleanDesc = String(description || '').trim().slice(0, 500);

      const idempKey = (typeof idempotencyKey === 'string' && /^[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey))
        ? idempotencyKey
        : crypto.createHash('sha256').update(`${cleanClient}-${numAmount}-${Date.now()}`).digest('hex');

      const amountCents = Math.round(numAmount * 100);
      const splitFn = typeof calculateSplitCents === 'function' 
        ? calculateSplitCents 
        : (c) => ({ opCents: Math.round(c * 0.7), rwaCents: Math.round(c * 0.3) });
      const { opCents, rwaCents } = splitFn(amountCents);
      const receivingAddress = typeof RECEIVING_ADDRESS !== 'undefined' ? RECEIVING_ADDRESS : '0x0000000000000000000000000000000000000000';

      const result = await db.runTransaction(async (transaction) => {
        const idempRef = db.collection('idempotency_keys').doc(idempKey);
        const idempDoc = await transaction.get(idempRef);
        if (idempDoc.exists) return idempDoc.data().response;

        const counterRef = db.collection('counters').doc('invoices');
        const counterDoc = await transaction.get(counterRef);
        let nextSeq = 1;
        if (counterDoc.exists) {
          nextSeq = (counterDoc.data().currentSeq || 0) + 1;
        }
        transaction.set(counterRef, { currentSeq: nextSeq }, { merge: true });

        const year = new Date().getFullYear();
        const invoiceId = `INV-${year}-${String(nextSeq).padStart(4, '0')}`;
        const invoiceRef = db.collection('invoices').doc(invoiceId);

        const invoiceRecord = {
          invoiceId,
          clientName: cleanClient,
          description: cleanDesc,
          currency: 'USDC',
          amountDue: numAmount,
          amountCents,
          receivingAddress,
          status: 'pending_payment',
          publicToken: crypto.randomBytes(16).toString('hex'),
          splitPreview: {
            operationalSpend70: opCents / 100,
            realEstateReserve30: rwaCents / 100
          },
          split: { opCents, rwaCents },
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        };

        transaction.set(invoiceRef, invoiceRecord);
        const responsePayload = { success: true, ...invoiceRecord };
        transaction.set(idempRef, { response: responsePayload, createdAt: admin.firestore.FieldValue.serverTimestamp() });

        return responsePayload;
      });

      const auditFn = typeof logAuditEvent === 'function' ? logAuditEvent : async () => {};
      await auditFn('INVOICE_CREATED', 'ADMIN', result.invoiceId, result, { required: true });
      
      const alertFn = typeof sendTelegramAlert === 'function' ? sendTelegramAlert : () => {};
      const safeMd = typeof mdSafe === 'function' ? mdSafe : (s) => s;
      alertFn(
        '📄 *New Invoice Created*\n' +
        '• ID: `' + result.invoiceId + '`\n' +
        '• Client: *' + safeMd(result.clientName) + '*\n' +
        '• Amount: *' + result.amountDue + ' USDC*'
      );
      return res.json(result);
    } catch (err) {
      console.error('[invoice-create] error:', err.message);
      return res.status(500).json({ success: false, error: 'Invoice creation failed' });
    }
  }
);

app.get(
  '/api/invoices/list',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const snapshot = await db.collection('invoices').orderBy('createdAt', 'desc').get();
      const invoices = [];
      snapshot.forEach((doc) => invoices.push(doc.data()));
      return res.json({ success: true, count: invoices.length, invoices });
    } catch (err) {
      console.error('[invoices-list] error:', err.message);
      return res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
  }
);

app.get(
  '/api/invoices/public/:token',
  typeof publicInvoiceLimiter !== 'undefined' ? publicInvoiceLimiter : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const token = String(req.params.token || '');
      if (!/^[a-f0-9]{32}$/.test(token)) return res.status(400).json({ error: 'invalid_token' });

      const snap = await db.collection('invoices').where('publicToken', '==', token).limit(1).get();
      if (snap.empty) return res.status(404).json({ error: 'not_found' });

      const inv = snap.docs[0].data();
      const settled = ['SETTLED', 'SPLIT_PENDING', 'SPLIT_EXECUTED'].includes(String(inv.status).toUpperCase());
      const iso = (ts) => (ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined);
      const recAddr = typeof RECEIVING_ADDRESS !== 'undefined' ? RECEIVING_ADDRESS : '0x0000000000000000000000000000000000000000';

      res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
      return res.json({
        invoiceId: inv.invoiceId,
        clientName: inv.clientName,
        description: inv.description,
        amountDue: inv.amountDue,
        receivingAddress: inv.receivingAddress || recAddr,
        status: settled ? 'PAID' : 'PENDING_PAYMENT',
        createdAt: iso(inv.createdAt),
        paidAt: settled ? iso(inv.paidAt) : undefined,
        txHash: settled ? inv.txHash : undefined
      });
    } catch (err) {
      console.error('[invoice-public] error:', err.message);
      return res.status(500).json({ error: 'Lookup failed' });
    }
  }
);

app.post(
  '/api/invoice/settle',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { invoiceId, txHash } = req.body || {};
      if (typeof invoiceId !== 'string' || !/^INV-\d{4}-\d{4,}$/.test(invoiceId)) {
        return res.status(400).json({ error: 'Invalid invoiceId' });
      }
      const txHashRe = typeof TXHASH_RE !== 'undefined' ? TXHASH_RE : /^0x[a-fA-F0-9]{64}$/;
      if (typeof txHash !== 'string' || !txHashRe.test(txHash)) {
        return res.status(400).json({ error: 'Invalid transaction hash' });
      }
      const hash = txHash.toLowerCase();

      const invRef = db.collection('invoices').doc(invoiceId);
      const invSnap = await invRef.get();
      if (!invSnap.exists) return res.status(404).json({ error: 'Invoice not found' });
      const inv = invSnap.data();
      if (String(inv.status).toUpperCase() !== 'PENDING_PAYMENT') {
        return res.status(409).json({ error: 'invoice_not_pending', status: inv.status });
      }

      if (typeof provider === 'undefined' || !provider) return res.status(503).json({ error: 'RPC provider unavailable' });
      const receipt = await provider.getTransactionReceipt(hash);
      if (!receipt) return res.status(404).json({ verified: false, message: 'Transaction pending or not found' });

      const latest = await provider.getBlockNumber();
      const confirmations = latest - Number(receipt.blockNumber) + 1;
      const minConf = typeof MIN_CONFIRMATIONS !== 'undefined' ? MIN_CONFIRMATIONS : 1;
      if (confirmations < minConf) {
        return res.status(202).json({ verified: false, message: 'Awaiting confirmations', confirmations });
      }
      if (Number(receipt.status) !== 1) return res.status(400).json({ verified: false, reason: 'Transaction reverted' });

      const recAddr = typeof RECEIVING_ADDRESS !== 'undefined' ? RECEIVING_ADDRESS : '0x0000000000000000000000000000000000000000';
      const payTo = String(inv.receivingAddress || recAddr).toLowerCase();
      const tokensMap = typeof TOKENS !== 'undefined' ? TOKENS : { USDC: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' } };
      const usdc = tokensMap.USDC.address.toLowerCase();
      const transferTopic = typeof TRANSFER_TOPIC !== 'undefined' ? TRANSFER_TOPIC : '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

      let received = 0n;
      for (const log of receipt.logs) {
        if (String(log.address).toLowerCase() !== usdc) continue;
        if (log.topics.length !== 3 || log.topics[0] !== transferTopic) continue;
        const to = ('0x' + log.topics[2].slice(26)).toLowerCase();
        if (to === payTo) received += BigInt(log.data);
      }
      
      const dueCents = BigInt(inv.amountCents || Math.round((inv.amountDue || 0) * 100));
      const unitsPerCent = typeof USDC_UNITS_PER_CENT !== 'undefined' ? USDC_UNITS_PER_CENT : 1000000n;
      const expected = dueCents * unitsPerCent;
      
      if (received < expected) {
        return res.status(400).json({
          verified: false,
          reason: 'insufficient_payment',
          received: received.toString(),
          expected: expected.toString()
        });
      }

      const claimFn = typeof claimDoc === 'function' ? claimDoc : async () => true;
      if (!(await claimFn('verified_txs', hash))) {
        return res.status(409).json({ verified: false, reason: 'Transaction already used' });
      }

      try {
        await db.runTransaction(async (t) => {
          const cur = await t.get(invRef);
          const httpErrFn = typeof httpError === 'function' ? httpError : (status, msg) => { const e = new Error(msg); e.status = status; e.expose = true; return e; };
          if (String(cur.data().status).toUpperCase() !== 'PENDING_PAYMENT') throw httpErrFn(409, 'invoice_not_pending');
          t.update(invRef, {
            status: 'SETTLED',
            txHash: hash,
            paidCents: Number(received / unitsPerCent),
            paidAt: admin.firestore.FieldValue.serverTimestamp()
          });
        });
      } catch (err) {
        await db.collection('verified_txs').doc(hash).delete().catch(() => {});
        throw err;
      }

      const auditFn = typeof logAuditEvent === 'function' ? logAuditEvent : async () => {};
      await auditFn('INVOICE_SETTLED', 'ADMIN', invoiceId, { txHash: hash, received: received.toString() }, { required: true });
      return res.json({ success: true, invoiceId, status: 'SETTLED', txHash: hash });
    } catch (err) {
      const httpErrFn = typeof httpError === 'function' ? httpError : (status, msg) => { const e = new Error(msg); e.status = status; e.expose = true; return e; };
      if (err.expose) return res.status(err.status).json({ error: err.message });
      console.error('[invoice-settle] error:', err.message);
      return res.status(500).json({ error: 'Settlement failed' });
    }
  }
);

app.post(
  '/api/invoice/execute-split',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    let invoiceId = '';
    let claimed = false;
    let attempted = false;
    try {
      invoiceId = req.body?.invoiceId;
      if (typeof invoiceId !== 'string' || !/^INV-\d{4}-\d{4,}$/.test(invoiceId)) {
        return res.status(400).json({ error: 'Invalid invoiceId' });
      }
      const invRef = db.collection('invoices').doc(invoiceId);
      const httpErrFn = typeof httpError === 'function' ? httpError : (status, msg) => { const e = new Error(msg); e.status = status; e.expose = true; return e; };

      const inv = await db.runTransaction(async (t) => {
        const snap = await t.get(invRef);
        if (!snap.exists) throw httpErrFn(404, 'Invoice not found');
        const d = snap.data();
        if (String(d.status).toUpperCase() !== 'SETTLED') throw httpErrFn(409, 'invoice_not_settled');
        t.update(invRef, { status: 'SPLIT_PENDING', splitStartedAt: admin.firestore.FieldValue.serverTimestamp() });
        return d;
      });
      claimed = true;

      const rwaCents = inv.split?.rwaCents ?? Math.round((inv.splitPreview?.realEstateReserve30 || 0) * 100);
      if (!Number.isSafeInteger(rwaCents) || rwaCents <= 0) throw httpErrFn(400, 'invalid_split_data');

      const splitOnchain = typeof SPLIT_ONCHAIN !== 'undefined' ? SPLIT_ONCHAIN : false;
      if (!splitOnchain) {
        await invRef.update({
          status: 'SPLIT_EXECUTED',
          splitMode: 'LEDGER_ONLY',
          splitExecutedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        claimed = false;
        const auditFn = typeof logAuditEvent === 'function' ? logAuditEvent : async () => {};
        await auditFn('SPLIT_EXECUTED', 'ADMIN', invoiceId, { mode: 'LEDGER_ONLY', rwaCents }, { required: true });
        return res.json({ success: true, invoiceId, mode: 'LEDGER_ONLY', status: 'SPLIT_EXECUTED' });
      }

      if (typeof operationalWallet === 'undefined' || !operationalWallet) throw httpErrFn(503, 'Signer unavailable');
      const rwaReserveAddr = typeof RWA_RESERVE_ADDRESS !== 'undefined' ? RWA_RESERVE_ADDRESS : '';
      const addrRe = typeof ADDRESS_RE !== 'undefined' ? ADDRESS_RE : /^0x[a-fA-F0-9]{40}$/;
      if (!addrRe.test(rwaReserveAddr)) throw httpErrFn(503, 'RWA_RESERVE_ADDRESS not configured');
      
      const recAddr = typeof RECEIVING_ADDRESS !== 'undefined' ? RECEIVING_ADDRESS : '0x0000000000000000000000000000000000000000';
      const payTo = String(inv.receivingAddress || recAddr).toLowerCase();
      if (operationalWallet.address.toLowerCase() !== payTo) throw httpErrFn(409, 'signer_is_not_receiving_wallet');
      
      const splitMaxUsdc = typeof SPLIT_MAX_USDC !== 'undefined' ? SPLIT_MAX_USDC : 10000;
      if (rwaCents / 100 > splitMaxUsdc) throw httpErrFn(400, 'SPLIT_OUT_OF_POLICY');

      const unitsPerCent = typeof USDC_UNITS_PER_CENT !== 'undefined' ? USDC_UNITS_PER_CENT : 1000000n;
      const units = BigInt(rwaCents) * unitsPerCent;
      const tokensMap = typeof TOKENS !== 'undefined' ? TOKENS : { USDC: { address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' } };
      const erc20Abi = typeof ERC20_ABI !== 'undefined' ? ERC20_ABI : ['function transfer(address to, uint256 value) returns (bool)', 'function balanceOf(address owner) view returns (uint256)'];
      const usdc = new ethers.Contract(tokensMap.USDC.address, erc20Abi, operationalWallet);

      const walletLockFn = typeof withWalletLock === 'function' ? withWalletLock : async (cb) => cb({ assertOwner: async () => {} });
      const txHash = await walletLockFn(async ({ assertOwner }) => {
        const [eth, bal] = await Promise.all([
          operationalWallet.provider.getBalance(operationalWallet.address),
          usdc.balanceOf(operationalWallet.address)
        ]);
        if (eth < 500000000000000n) throw httpErrFn(400, 'ABORTED_LOW_GAS');
        if (bal < units) throw httpErrFn(400, 'INSUFFICIENT_USDC');
        if (typeof assertOwner === 'function') await assertOwner();
        attempted = true;
        const tx = await usdc.transfer(rwaReserveAddr, units);
        await invRef.update({ splitTxHash: tx.hash }).catch((e) => console.error('[split] could not record tx hash:', tx.hash, e.message));
        return tx.hash;
      });

      let receipt = null;
      try { receipt = await provider.waitForTransaction(txHash, 1, 60000); } catch { /* handled below */ }

      if (receipt && Number(receipt.status) === 1) {
        await invRef.update({
          status: 'SPLIT_EXECUTED',
          splitMode: 'ONCHAIN',
          splitTxHash: txHash,
          splitExecutedAt: admin.firestore.FieldValue.serverTimestamp()
        });
        const auditFn = typeof logAuditEvent === 'function' ? logAuditEvent : async () => {};
        await auditFn('SPLIT_EXECUTED', 'ADMIN', invoiceId, { mode: 'ONCHAIN', rwaCents, txHash }, { required: true });
        return res.json({ success: true, invoiceId, mode: 'ONCHAIN', status: 'SPLIT_EXECUTED', txHash });
      }

      const alertFn = typeof sendTelegramAlert === 'function' ? sendTelegramAlert : () => {};
      alertFn('⚠️ Split for ' + invoiceId + ' needs manual review. Tx: ' + txHash);
      return res.status(202).json({
        success: false,
        invoiceId,
        txHash,
        message: 'Split transaction submitted but not confirmed. Invoice stays SPLIT_PENDING; check BaseScan.'
      });
    } catch (err) {
      if (claimed && !attempted) {
        await db.collection('invoices').doc(invoiceId).update({ status: 'SETTLED' }).catch(() => {});
      }
      const alertFn = typeof sendTelegramAlert === 'function' ? sendTelegramAlert : () => {};
      if (attempted) alertFn('⚠️ Split error after send attempt for ' + invoiceId + '. Manual review needed.');
      if (err.name === 'LockTimeoutError') {
        res.set('Retry-After', '5');
        return res.status(503).json({ error: 'Busy, retry shortly' });
      }
      if (err.expose) return res.status(err.status).json({ error: err.message });
      console.error('[invoice-split] error:', err.message);
      return res.status(500).json({ error: 'Split failed' });
    }
  }
);

app.get(
  '/api/treasury/export/csv',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const snapshot = await db.collection('invoices').orderBy('createdAt', 'desc').get();
      const sanitizeCSV = (field) => {
        let str = String(field || '').replace(/"/g, '""');
        if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
        return `"${str}"`;
      };

      const csvLines = ['Invoice ID,Client Name,Description,Amount USDC,70% Op (USDC),30% RWA (USDC),Status'];
      snapshot.forEach((doc) => {
        const inv = doc.data();
        csvLines.push([
          sanitizeCSV(inv.invoiceId),
          sanitizeCSV(inv.clientName),
          sanitizeCSV(inv.description),
          ((inv.amountCents || (inv.amountDue * 100) || 0) / 100).toFixed(2),
          ((inv.split?.opCents || (inv.splitPreview?.operationalSpend70 * 100) || 0) / 100).toFixed(2),
          ((inv.split?.rwaCents || (inv.splitPreview?.realEstateReserve30 * 100) || 0) / 100).toFixed(2),
          sanitizeCSV(inv.status)
        ].join(','));
      });

      res.set({
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="treasury-ledger-${Date.now()}.csv"`
      });
      return res.send(csvLines.join('\n'));
    } catch (err) {
      console.error('[treasury-csv] error:', err.message);
      return res.status(500).json({ error: 'Internal Server Error' });
    }
  }
);

app.get(
  '/api/treasury/summary',
  typeof adminLimiter !== 'undefined' ? adminLimiter : (_req, _res, next) => next(),
  typeof requireAdminKey !== 'undefined' ? requireAdminKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const snapshot = await db.collection('invoices').get();
      let totalVolumeCents = 0;
      let totalOpCents = 0;
      let totalRwaCents = 0;

      snapshot.forEach((doc) => {
        const inv = doc.data();
        if (inv.status !== 'void') {
          totalVolumeCents += inv.amountCents || Math.round((inv.amountDue || 0) * 100);
          totalOpCents += inv.split?.opCents || Math.round((inv.splitPreview?.operationalSpend70 || 0) * 100);
          totalRwaCents += inv.split?.rwaCents || Math.round((inv.splitPreview?.realEstateReserve30 || 0) * 100);
        }
      });

      return res.json({
        success: true,
        count: snapshot.size,
        totalVolume: (totalVolumeCents / 100).toFixed(2),
        totalOperational: (totalOpCents / 100).toFixed(2),
        totalRWA: (totalRwaCents / 100).toFixed(2)
      });
    } catch (err) {
      console.error('[treasury-summary] error:', err.message);
      return res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
  }
);

app.post(
  '/api/fulfill-mint',
  typeof requireApiKey !== 'undefined' ? requireApiKey : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { recipientAddress, amountInEther, sessionId: customSessionId } = req.body || {};
      const isAddrFn = typeof isAddress === 'function' ? isAddress : () => true;
      if (!recipientAddress || !isAddrFn(recipientAddress)) {
        return res.status(400).json({ error: 'Valid recipientAddress required' });
      }
      if (typeof operationalWallet === 'undefined' || !operationalWallet) {
        return res.status(503).json({ error: 'Signer unavailable' });
      }

      const amountStr = String(amountInEther ?? '0.01');
      const fulfillMaxEth = typeof FULFILL_MAX_ETH !== 'undefined' ? FULFILL_MAX_ETH : 1;
      if (!/^\d{1,3}(\.\d{1,18})?$/.test(amountStr) || !(Number(amountStr) > 0) || Number(amountStr) > fulfillMaxEth) {
        return res.status(400).json({ error: 'AMOUNT_OUT_OF_POLICY', maxEther: fulfillMaxEth });
      }

      const sessionId = customSessionId ? String(customSessionId).slice(0, 100) : crypto.randomUUID();

      const walletLockFn = typeof withWalletLock === 'function' ? withWalletLock : async (cb) => cb({ assertOwner: async () => {} });
      const txHash = await walletLockFn(async ({ assertOwner }) => {
        if (typeof assertOwner === 'function') await assertOwner();
        const nonce = await operationalWallet.getNonce('pending');
        const parseUnitsFn = typeof parseUnits === 'function' ? parseUnits : (val) => BigInt(Number(val) * 1e18);
        const tx = await operationalWallet.sendTransaction({
          to: recipientAddress,
          value: parseUnitsFn(amountStr, 18),
          nonce
        });
        return tx.hash;
      });

      const auditFn = typeof logAuditEvent === 'function' ? logAuditEvent : async () => {};
      await auditFn('FULFILL_MINT', 'API_USER', sessionId, { recipientAddress, amountStr, txHash }, { required: true });
      return res.json({ success: true, sessionId, txHash });
    } catch (err) {
      if (err.name === 'LockTimeoutError') {
        res.set('Retry-After', '5');
        return res.status(503).json({ error: 'Service temporarily unavailable due to lock contention', retryAfterSeconds: 5 });
      }
      console.error('[fulfill-mint] error:', err.message);
      return res.status(500).json({ error: 'Fulfillment failed' });
    }
  }
);

app.get('/invoice', (_req, res) => {
  res.set({ 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' });
  res.sendFile(path.join(__dirname, 'public', 'client-invoice.html'));
});

// ---------------------------------------------------------------------------
// Gemini AI Integration (Free Tier: gemini-dapp-rcswork)
// ---------------------------------------------------------------------------
const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const ai = geminiApiKey && typeof GoogleGenAI !== 'undefined' ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

if (!ai) {
  console.warn('[gemini] GEMINI_API_KEY is not set or GoogleGenAI unavailable: AI generation endpoints will be disabled.');
}

app.post(
  '/api/ai/generate',
  typeof globalLimiter !== 'undefined' ? globalLimiter : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      if (!ai) {
        return res.status(503).json({ error: 'AI service not configured on server' });
      }

      const { prompt } = req.body || {};
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Valid prompt string is required' });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      return res.json({
        success: true,
        text: response.text,
        model: 'gemini-2.5-flash'
      });
    } catch (err) {
      console.error('[gemini] generation error:', err.message);
      return res.status(500).json({ error: 'Failed to generate AI response', details: err.message });
    }
  }
);

// ---------------------------------------------------------------------------
// Midday Puzzle Verification & Gold Reward Endpoint
// ---------------------------------------------------------------------------
app.post(
  '/api/puzzle/verify',
  typeof tapLimiter !== 'undefined' ? tapLimiter : (_req, _res, next) => next(),
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { answer, walletAddress, fid } = req.body || {};
      
      if (!answer || typeof answer !== 'string') {
        return res.status(400).json({ success: false, error: 'Answer is required.' });
      }

      const cleanAnswer = answer.trim().toLowerCase();
      const validAnswers = ['base', 'base l2', 'ethereum base', 'base network', 'l2'];
      
      const isCorrect = validAnswers.some(valid => cleanAnswer.includes(valid));
      if (!isCorrect) {
        return res.status(400).json({ success: false, error: 'Incorrect solution! Try again.' });
      }

      const userId = fid ? String(fid) : (walletAddress ? walletAddress.toLowerCase() : 'guest_user');
      const todayFn = typeof dayKey === 'function' ? dayKey() : new Date().toISOString().slice(0, 10);
      const puzzleDocId = `puzzle_${todayFn}_${userId}`;

      const claimFn = typeof claimDoc === 'function' ? claimDoc : async () => true;
      const claimed = await claimFn('puzzle_claims', puzzleDocId);
      if (!claimed) {
        return res.status(409).json({ success: false, error: "You've already solved today's puzzle!" });
      }

      const ref = db.collection('tap_rewards').doc(userId);
      const rewardAmount = 50.00;

      const result = await db.runTransaction(async (t) => {
        const snap = await t.get(ref);
        const d = snap.exists ? snap.data() : {};
        const currentBalance = d.goldBalance || 0;
        const newBalance = Math.round((currentBalance + rewardAmount) * 100) / 100;

        t.set(ref, {
          fid: fid || d.fid || null,
          walletAddress: walletAddress || d.walletAddress || null,
          goldBalance: newBalance,
          lastPuzzleSolved: todayFn,
          updatedAt: new Date().toISOString()
        }, { merge: true });

        return { goldBalance: newBalance, rewarded: rewardAmount };
      });

      return res.json({
        success: true,
        message: '🧩 Cipher Solved! 50.00 Sovereign Gold added to your vault.',
        data: result
      });

    } catch (err) {
      console.error('[puzzle-verifier] error:', err.message);
      return res.status(500).json({ success: false, error: 'Puzzle verification failed.' });
    }
  }
);

// ---------------------------------------------------------------------------
// Live Farcaster Cast Broadcast Endpoint (Neynar API Integration)
// ---------------------------------------------------------------------------
app.post('/api/farcaster/cast', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token || token !== process.env.MCP_API_KEY) {
      return res.status(200).json({ success: false, error: 'Unauthorized MCP token.' });
    }

    const { text, embedUrl } = req.body || {};
    if (!text) {
      return res.status(400).json({ success: false, error: 'Cast text is required.' });
    }

    const neynarApiKey = process.env.NEYNAR_API_KEY;
    const signerUuid = process.env.FARCASTER_SIGNER_UUID;

    if (neynarApiKey && signerUuid) {
      const neynarRes = await fetch('https://api.neynar.com/v2/farcaster/cast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api_key': neynarApiKey
        },
        body: JSON.stringify({
          signer_uuid: signerUuid,
          text: text,
          embeds: embedUrl ? [{ url: embedUrl }] : []
        })
      });

      const neynarData = await neynarRes.json();
      if (!neynarRes.ok) {
        throw new Error(neynarData.message || 'Neynar API broadcast failed.');
      }

      console.log('🚀 [farcaster-LIVE] Cast published successfully! Hash:', neynarData.cast?.hash);
      return res.json({ success: true, live: true, cast: neynarData.cast });
    } else {
      console.warn('⚠️ [farcaster-sim] NEYNAR_API_KEY or FARCASTER_SIGNER_UUID missing. Simulating cast:');
      console.log(`[farcaster-cast-sim] Text: "${text}" | Embed: ${embedUrl}`);
      return res.json({ success: true, live: false, simulated: true });
    }
  } catch (err) {
    console.error('[farcaster-cast] Error publishing cast:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to publish cast.', details: err.message });
  }
});

// ---------------------------------------------------------------------------
// Farcaster Mini-App Notification Token Registration Endpoint
// ---------------------------------------------------------------------------
app.post(
  '/api/notifications/register',
  typeof requireDb !== 'undefined' ? requireDb : (_req, _res, next) => next(),
  async (req, res) => {
    try {
      const { fid, notificationDetails } = req.body || {};

      if (!fid) {
        return res.status(400).json({ success: false, error: 'FID is required.' });
      }

      if (!notificationDetails || !notificationDetails.token || !notificationDetails.url) {
        return res.status(400).json({ success: false, error: 'Valid notificationDetails (token and url) are required.' });
      }

      const userId = String(fid);
      const ref = db.collection('farcaster_notifications').doc(userId);

      await ref.set({
        fid: userId,
        token: notificationDetails.token,
        url: notificationDetails.url,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      console.log(`[notifications] Registered push notification token for FID: ${userId}`);

      return res.json({
        success: true,
        message: '🔔 Notifications successfully registered for Sovereign updates!'
      });

    } catch (err) {
      console.error('[notifications] registration error:', err.message);
      return res.status(500).json({ success: false, error: 'Failed to register notification token.' });
    }
  }
);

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

export default app;

console.log('[startup] Checking server listener trigger. FUNCTION_TARGET:', process.env.FUNCTION_TARGET);
if (!process.env.FUNCTION_TARGET || process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`🚀 Sovereign backend active and listening on port ${PORT}`);
  });
}
