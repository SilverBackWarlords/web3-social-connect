import { registerMerchRoutes } from './merchRoutes.mjs';
// server.mjs — Hardened, Clean, Fully Merged Sovereign Backend (ESM)

import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import helmet from 'helmet';
import admin from 'firebase-admin';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { ethers } from 'ethers';
import { GoogleGenAI } from '@google/genai';
import { parseWebhookEvent, verifyAppKeyWithNeynar } from '@farcaster/miniapp-node';
import mcpRouter from './mcpRouter.js';
import createFarcasterBridgeRouter from './farcasterBridgeRoute.js';
import { globalLimiter, strictLimiter } from './middleware/rateLimiter.js';
import { createNotificationsRouter } from './notifications.js';
import { createLock } from './firestoreLock.js';

import { storeRouter, storeWebhookMiddleware } from './server/storeRouter.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
for (const stream of [process.stdout, process.stderr]) {
  stream?.on?.("error", (err) => {
    if (err?.code === "EPIPE") return;
    throw err;
  });
}

// Rate Limiter Fallbacks
const safeGlobalLimiter = typeof globalLimiter === 'function' ? globalLimiter : (_req, _res, next) => next();
const safeStrictLimiter = typeof strictLimiter === 'function' ? strictLimiter : (_req, _res, next) => next();

const safeWebhookLimiter = safeStrictLimiter;
const safeMcpLimiter = safeStrictLimiter;
const safeProxyLimiter = safeStrictLimiter;
const safeSwapLimiter = safeStrictLimiter;
const safeTapLimiter = safeStrictLimiter;
const safeCheckoutLimiter = safeStrictLimiter;
const safeAdminLimiter = safeStrictLimiter;
const safePublicInvoiceLimiter = safeGlobalLimiter;

// Helpers & Constants
const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TXHASH_RE = /^0x[a-fA-F0-9]{64}$/;
const dayKey = () => new Date().toISOString().slice(0, 10);

const verifyMessage = ethers.verifyMessage || ethers.utils?.verifyMessage;
const isAddress = ethers.isAddress || ethers.utils?.isAddress;
const parseUnits = ethers.parseUnits || ethers.utils?.parseUnits;
const formatUnits = ethers.formatUnits || ethers.utils?.formatUnits;

const PAYPAL_API_BASE = process.env.PAYPAL_MODE === 'live'
  ? 'https://api-m.paypal.com'
  : 'https://api-m.sandbox.paypal.com';

const STORE_FRONTEND_URL = process.env.STORE_FRONTEND_URL || 'https://web3-social-connect.onrender.com';

function getPrintfulToken() {
  return (process.env.PRINTFUL_API_KEY || process.env.PRINTFUL_API_TOKEN || '').trim();
}

async function getPayPalAccessToken() {
  const clientId = process.env.PAYPAL_CLIENT_ID || process.env.VITE_PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_SECRET;

  if (!clientId || !secret) {
    throw new Error('Missing PayPal client ID or secret in environment variables.');
  }

  const auth = Buffer.from(`${clientId}:${secret}`).toString('base64');
  const response = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: 'POST',
    body: 'grant_type=client_credentials',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });

  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error('Failed to obtain PayPal access token.');
  }

  return data.access_token;
}

// API Key Guards
const AUTH_FAIL_WINDOW_MS = 15 * 60 * 1000;
const AUTH_FAIL_MAX = 10;
const authFailures = new Map();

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
    return res.status(401).json({ error: 'Unauthorized' });
  };
}
const requireApiKey = makeKeyGuard('MCP_API_KEY');
const requireAdminKey = makeKeyGuard('ADMIN_API_KEY');

// Treasury Constants & Firebase Setup
const RECEIVING_ADDRESS = process.env.RECEIVING_ADDRESS || '0x370495330547A1DdA7AbaB280fc0d858Cda65E54';
const USDC_UNITS_PER_CENT = 10000n;
const TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)');
const FULFILL_MAX_ETH = Number(process.env.FULFILL_MAX_ETH || 0.01);

const SPLIT_ONCHAIN = process.env.SPLIT_ONCHAIN === '1';
const RWA_RESERVE_ADDRESS = (process.env.RWA_RESERVE_ADDRESS || '').trim();
const SPLIT_MAX_USDC = Number(process.env.SPLIT_MAX_USDC || 5000);
const ERC20_ABI = [
  'function transfer(address to, uint256 value) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)'
];

// Explicit Firebase Initialization (Fixes PERMISSION_DENIED & Render default credentials)
function loadFirebaseCredential() {
  const inlineJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (inlineJson) {
    const parsed = JSON.parse(inlineJson);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return {
      credential: admin.credential.cert(parsed),
      source: 'FIREBASE_SERVICE_ACCOUNT_JSON'
    };
  }

  const base64Json = String(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '').trim();
  if (base64Json) {
    const decoded = Buffer.from(base64Json, 'base64').toString('utf8');
    const parsed = JSON.parse(decoded);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return {
      credential: admin.credential.cert(parsed),
      source: 'FIREBASE_SERVICE_ACCOUNT_BASE64'
    };
  }

  const secretPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    '/home/rcsonework/secrets/merchant-service-account.json';

  if (fs.existsSync(secretPath)) {
    const parsed = JSON.parse(fs.readFileSync(secretPath, 'utf8'));
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return {
      credential: admin.credential.cert(parsed),
      source: `file:${secretPath}`
    };
  }

  return {
    credential: admin.credential.applicationDefault(),
    source: 'applicationDefault'
  };
}

if (!admin.apps.length) {
  try {
    const { credential, source } = loadFirebaseCredential();
    admin.initializeApp({ credential });
    console.log(`[firebase] Initialized successfully using ${source}.`);
  } catch (err) {
    console.warn('[firebase] Initialization warning:', err.message);
  }
}

let db = null;
try {
  if (admin.apps.length) db = admin.firestore();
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

let walletLockImpl = null;
function getWalletLock() {
  if (!db || typeof createLock !== 'function') return null;
  if (!walletLockImpl) walletLockImpl = createLock(db);
  return walletLockImpl;
}

function withWalletLock(fn, opts = {}) {
  const lock = getWalletLock();
  if (!lock) return Promise.reject(new Error('Wallet lock unavailable'));
  return lock('hot-wallet', fn, { ttlMs: 60000, acquireTimeoutMs: 30000, ...opts });
}

function calculateSplitCents(totalCents) {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) throw new Error('Invalid totalCents');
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
    if (required) throw err;
    return false;
  }
}

// Express App Setup
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' } }));

const allowedOrigins = [
  'http://localhost:3000', 'http://127.0.0.1:3000',
  'https://web3-social-connect.web.app', 'https://silverbackwarlords.github.io', 'https://web3-social-connect.onrender.com',
  ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
];
app.use(cors({
  origin(origin, callback) { callback(null, !origin || allowedOrigins.includes(origin)); },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Payment-Proof']
}));

app.use(express.static(path.join(__dirname, 'dist')));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (_req, res) => {
  if (fs.existsSync(path.join(__dirname, 'dist', 'index.html'))) {
    return res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  }
  return res.sendFile(path.join(__dirname, 'index.html'));
});

// Blockchain RPC
const makeRpc = (url) => new ethers.JsonRpcProvider(url, 8453, { staticNetwork: true });
const PRIMARY_RPC = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
const signerProvider = makeRpc(PRIMARY_RPC);
const provider = signerProvider;

let operationalWallet = null;
const rawPrivateKey = (process.env.OPERATIONAL_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || '').trim();
if (rawPrivateKey) {
  try {
    operationalWallet = new ethers.Wallet(rawPrivateKey.startsWith('0x') ? rawPrivateKey : `0x${rawPrivateKey}`, signerProvider);
    console.log('[signer] Operational wallet loaded:', operationalWallet.address);
  } catch (err) {
    console.warn('[signer] Failed to load wallet:', err.message);
  }
}

// Global Middleware & Routers
if (mcpRouter) {
  app.use('/mcp', safeMcpLimiter, mcpRouter);
}

app.use('/api/', safeGlobalLimiter);
app.use('/api/web3/', safeStrictLimiter);
app.use(express.json({ limit: '100kb' }));
app.post('/api/farcaster/webhook', async (req, res) => {
  try {
    const data = await parseWebhookEvent(req.body, verifyAppKeyWithNeynar);
    const { fid, appFid, event } = data;
    const database = typeof db !== 'undefined' && db ? db : admin.firestore();

    if (!database) {
      return res.status(503).json({ error: 'Storage unavailable' });
    }

    const docRef = database.collection('farcaster_tokens').doc(String(fid));

    switch (event.event) {
      case 'miniapp_added':
      case 'notifications_enabled':
        if (event.notificationDetails) {
          await docRef.set(
            {
              fid,
              appFid,
              url: event.notificationDetails.url,
              token: event.notificationDetails.token,
              enabled: true,
              updatedAt: Date.now()
            },
            { merge: true }
          );
        }
        break;

      case 'miniapp_removed':
      case 'notifications_disabled':
        await docRef.delete().catch(() => {});
        break;
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[farcaster-webhook] Verification failed:', err?.message || err);
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }
});

app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.text({ type: ['application/graphql', 'text/plain'], limit: '100kb' }));

if (storeRouter) {
  app.use('/api/store', storeRouter);
}

if (typeof createFarcasterBridgeRouter === 'function') {
  app.use(createFarcasterBridgeRouter({
    requireApiKey,
    rateLimiter: safeProxyLimiter
  }));
}

if (typeof createNotificationsRouter === 'function') {
  app.use('/api/notify', createNotificationsRouter({
    getDb: () => db,
    requireApiKey,
    frontendUrl: (process.env.FRONTEND_URL || "https://web3-social-connect.web.app").trim()
  }));
}

// ---------------------------------------------------------------------------
// Server-Side Canonical Price & Regional Shipping Catalog
// ---------------------------------------------------------------------------
function getShippingUsd(countryCode) {
  const code = String(countryCode || 'US').trim().toUpperCase();
  if (code === 'US' || code === 'USA') return 5.00;
  if (code === 'CA' || code === 'CAN') return 8.50;
  return 12.99; // All other international destinations
}

const FALLBACK_CATALOG_PRICES = {
  '5619140698': { name: 'Stainless steel tumbler', price: 28.34 },
  '5619140696': { name: 'Black Glossy Mug / 15 oz', price: 11.87 },
  '5619140694': { name: 'Tapered stainless steel tumbler', price: 32.46 },
  '5619140682': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / S', price: 62.40 },
  '5619140683': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / M', price: 62.40 },
  '5619140684': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / L', price: 62.40 },
  '5619140685': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / XL', price: 62.40 },
  '5619140686': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / 2XL', price: 65.00 },
  '5619140687': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / 3XL', price: 67.60 },
  '5619140688': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / S', price: 62.40 },
  '5619140689': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / M', price: 62.40 },
  '5619140690': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / L', price: 62.40 },
  '5619140691': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / XL', price: 62.40 },
  '5619140692': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / 2XL', price: 65.00 },
  '5619140693': { name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / 3XL', price: 67.60 },
  '5619140681': { name: 'Dad hat', price: 19.42 },
  '5619140679': { name: 'Laptop Sleeve / 13″', price: 28.05 },
  '5619140680': { name: 'Laptop Sleeve / 15″', price: 30.76 },
  '5619140668': { name: 'White glossy mug / 11 oz', price: 7.89 },
  '5619140669': { name: 'White glossy mug / 15 oz', price: 10.54 },
  '5619140670': { name: 'White glossy mug / 20 oz', price: 12.60 },
  '5619140660': { name: 'Unisex classic tee / S', price: 12.27 },
  '5619140661': { name: 'Unisex classic tee / M', price: 12.27 },
  '5619140662': { name: 'Unisex classic tee / L', price: 12.27 },
  '5619140663': { name: 'Unisex classic tee / XL', price: 12.27 },
  '5619140664': { name: 'Unisex classic tee / 2XL', price: 14.87 },
  '5619140665': { name: 'Unisex classic tee / 3XL', price: 17.47 },
  '5619140666': { name: 'Unisex classic tee / 4XL', price: 20.07 },
  '5619140667': { name: 'Unisex classic tee / 5XL', price: 22.67 },
  '5619140654': { name: 'Copper Vacuum Insulated Bottle', price: 33.97 },
  '5619140616': { name: 'Scented soy candle', price: 14.95 }
};

function buildCatalogLookup() {
  const prices = { ...FALLBACK_CATALOG_PRICES };
  const aliasToSku = {};

  for (const [variantId] of Object.entries(prices)) {
    aliasToSku[variantId.toLowerCase()] = variantId;
  }

  const slugToFallbackSku = {
    "stainless-steel-tumbler": "5619140698",
    "black-glossy-mug": "5619140696",
    "tapered-stainless-steel-tumbler": "5619140694",
    "unisex-garment-dyed-vintage-hoodie": "5619140682",
    "dad-hat": "5619140681",
    "laptop-sleeve": "5619140679",
    "white-glossy-mug": "5619140668",
    "unisex-classic-tee": "5619140660",
    "copper-vacuum-insulated-bottle": "5619140654",
    "scented-soy-candle": "5619140616"
  };

  for (const [slug, vId] of Object.entries(slugToFallbackSku)) {
    if (prices[vId]) {
      aliasToSku[slug] = vId;
      aliasToSku[`/merch/${slug}`] = vId;
    }
  }

  try {
    const hereDir = typeof __dirname !== "undefined"
      ? __dirname
      : path.dirname(fileURLToPath(import.meta.url));

    const candidates = [
      path.join(hereDir, "products.printful.json"),
      path.resolve("products.printful.json"),
      path.join(hereDir, "public", "merch-snapshot.json"),
      path.resolve("public", "merch-snapshot.json")
    ];

    let pfData = null;
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf8"));
        const list = Array.isArray(parsed) ? parsed : parsed?.products;
        if (Array.isArray(list) && list.length > 0) {
          pfData = Array.isArray(parsed) ? { products: parsed } : parsed;
          break;
        }
      }
    }

    if (pfData?.products) {
      for (const prod of pfData.products) {
        const slug = String(prod.id || "").trim().toLowerCase();
        const variants = Array.isArray(prod.variants) ? prod.variants : [];

        for (let i = 0; i < variants.length; i++) {
          const v = variants[i];
          const vId = String(v.sync_variant_id || v.id || "").trim();
          const vPrice = Number(v.price);

          if (vId && Number.isFinite(vPrice) && vPrice > 0) {
            prices[vId] = { name: v.name || prod.name, price: vPrice };
            aliasToSku[vId.toLowerCase()] = vId;

            if (v.sku) {
              aliasToSku[String(v.sku).trim().toLowerCase()] = vId;
            }
            if (slug && (!aliasToSku[slug] || i === 0)) {
              aliasToSku[slug] = vId;
              aliasToSku[`/merch/${slug}`] = vId;
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn("[catalog] Using built-in catalog fallback:", err.message);
  }

  return { prices, aliasToSku };
}

const { prices: CATALOG_PRICES, aliasToSku: CATALOG_ALIAS_TO_SKU } = buildCatalogLookup();

function resolveCatalogSku(rawInput) {
  const cleaned = String(rawInput || "").trim();
  if (!cleaned) return "";
  if (CATALOG_PRICES[cleaned]) return cleaned;
  return CATALOG_ALIAS_TO_SKU[cleaned.toLowerCase()] || cleaned;
}

// 1. Create PayPal Order Endpoint (Server-Enforced Regional Pricing)
app.post('/api/create-paypal-order', safeCheckoutLimiter, async (req, res) => {
  try {
    const rawKey = req.body?.productKey || req.body?.variantId || req.body?.sku || '';
    const sku = resolveCatalogSku(rawKey);
    const countryCode = String(req.body?.countryCode || req.body?.shippingDetails?.country || 'US').trim().toUpperCase();
    const catalogItem = CATALOG_PRICES[sku];

    if (!catalogItem) {
      return res.status(400).json({ error: 'Invalid or unrecognized product SKU.' });
    }

    const shippingUsd = getShippingUsd(countryCode);
    const itemPrice = catalogItem.price.toFixed(2);
    const shippingPrice = shippingUsd.toFixed(2);
    const totalPrice = (catalogItem.price + shippingUsd).toFixed(2);

    const accessToken = await getPayPalAccessToken();

    const response = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [{
          reference_id: sku,
          custom_id: countryCode,
          description: catalogItem.name,
          amount: {
            currency_code: 'USD',
            value: totalPrice,
            breakdown: {
              item_total: { currency_code: 'USD', value: itemPrice },
              shipping: { currency_code: 'USD', value: shippingPrice }
            }
          },
          items: [{
            name: catalogItem.name,
            unit_amount: { currency_code: 'USD', value: itemPrice },
            quantity: '1',
            sku
          }]
        }],
        application_context: {
          return_url: `${STORE_FRONTEND_URL}/success.html`,
          cancel_url: `${STORE_FRONTEND_URL}/cancel.html`
        }
      })
    });

    const order = await response.json();
    if (!response.ok) {
      console.error('[paypal] Order creation rejected:', order);
      return res.status(400).json({ error: 'PayPal rejected order creation.' });
    }

    const approveLink = order.links?.find((l) => l.rel === 'approve')?.href;
    if (!approveLink) {
      console.error('[paypal] Missing approve link:', order);
      return res.status(400).json({ error: 'Failed to retrieve PayPal approval URL.' });
    }

    return res.json({ id: order.id, url: approveLink, sku, shippingUsd, totalPrice });
  } catch (err) {
    console.error('[paypal] Order Creation Exception:', err);
    return res.status(500).json({ error: 'Internal checkout error.' });
  }
});

// 2. Capture PayPal Payment & Trigger Printful Fulfillment (Verified SKU & Regional Shipping)
app.post('/api/capture-paypal-order', safeCheckoutLimiter, async (req, res) => {
  try {
    const orderID = String(req.body?.orderID || '').trim();
    const shippingDetails = req.body?.shippingDetails;

    if (!orderID || !/^[A-Z0-9]{10,30}$/i.test(orderID)) {
      return res.status(400).json({ error: 'Invalid or missing orderID.' });
    }

    if (
      !shippingDetails?.name ||
      !shippingDetails?.address1 ||
      !shippingDetails?.city ||
      !shippingDetails?.country ||
      !shippingDetails?.zip
    ) {
      return res.status(400).json({ error: 'Complete shipping address is required for fulfillment.' });
    }

    const accessToken = await getPayPalAccessToken();

    const captureRes = await fetch(
      `${PAYPAL_API_BASE}/v2/checkout/orders/${encodeURIComponent(orderID)}/capture`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        }
      }
    );
    const captureData = await captureRes.json();

    if (captureData.status !== 'COMPLETED') {
      console.warn('[paypal] Payment not completed:', captureData.status);
      return res.status(400).json({ error: 'Payment not completed by PayPal.' });
    }

    const purchaseUnit = captureData.purchase_units?.[0];
    const verifiedSku = resolveCatalogSku(purchaseUnit?.reference_id || '');
    const catalogItem = CATALOG_PRICES[verifiedSku];

    if (!catalogItem) {
      console.error('[security] Captured order has unrecognized SKU:', verifiedSku);
      return res.status(400).json({ error: 'Order SKU verification failed.' });
    }

    const expectedShipping = getShippingUsd(shippingDetails.country);
    const expectedTotal = (catalogItem.price + expectedShipping).toFixed(2);
    const capturedAmount = purchaseUnit?.payments?.captures?.[0]?.amount?.value;

    if (capturedAmount && capturedAmount !== expectedTotal) {
      console.error('[security] Captured amount mismatch:', {
        capturedAmount,
        expectedTotal,
        verifiedSku,
        country: shippingDetails.country
      });
      return res.status(400).json({ error: 'Captured payment amount or shipping region mismatch.' });
    }

    const printfulToken = getPrintfulToken();
    if (!printfulToken) {
      console.error('[printful] Missing PRINTFUL_API_KEY / PRINTFUL_API_TOKEN.');
      return res.status(500).json({ error: 'Fulfillment configuration unavailable.' });
    }

    const shouldConfirmPrintful =
      String(process.env.PRINTFUL_CONFIRM || '').toLowerCase() === 'true';

    const printfulRes = await fetch('https://api.printful.com/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${printfulToken}`
      },
      body: JSON.stringify({
        external_id: orderID,
        confirm: shouldConfirmPrintful,
        recipient: {
          name: String(shippingDetails.name).slice(0, 100),
          address1: String(shippingDetails.address1).slice(0, 150),
          city: String(shippingDetails.city).slice(0, 100),
          state_code: String(shippingDetails.state || '').slice(0, 20),
          country_code: String(shippingDetails.country).trim().toUpperCase().slice(0, 5),
          zip: String(shippingDetails.zip).slice(0, 20)
        },
        items: [{
          sync_variant_id: Number(verifiedSku),
          quantity: 1
        }]
      })
    });

    const printfulData = await printfulRes.json();
    if (!printfulRes.ok) {
      console.error('[printful] Order submission error:', printfulData);
      return res.status(502).json({
        success: true,
        warning: 'Payment captured; fulfillment queued for manual review.'
      });
    }

    return res.json({ success: true, orderId: orderID });
  } catch (err) {
    console.error('[handshake] Capture & Fulfillment Exception:', err);
    return res.status(500).json({ error: 'Internal fulfillment processing error.' });
  }
});

// ---------------------------------------------------------------------------
// Token Registry & Swap Engine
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

const ONEINCH_ROUTER_V6 = '0x111111125421cA6dc452d289314280a0f8842A65'.toLowerCase();
const SWAP_LIMITS = {
  ETH: { perSwap: 0.05, daily: 0.25 },
  WETH: { perSwap: 0.05, daily: 0.25 },
  USDC: { perSwap: 150, daily: 500 }
};
const SWAP_ROUTES = ['/api/1inch/execute-swap', '/api/1inch/settle', '/api/mcp/settlement', '/api/mcp/trade-to-stable'];

async function reserveDailyVolume(symbol, amount, cap) {
  if (!db) return false;
  const currentDayKey = dayKey();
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
  const currentDayKey = dayKey();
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
  safeSwapLimiter,
  (req, res, next) => {
    if (process.env.SWAP_KILL_SWITCH === '1' || process.env.MCP_KILL_SWITCH === '1') {
      return res.status(403).json({ error: 'SWAP_DISABLED' });
    }
    return next();
  },
  requireApiKey,
  async (req, res) => {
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

      const txHash = await withWalletLock(async ({ assertOwner }) => {
        const balance = await operationalWallet.provider.getBalance(operationalWallet.address);
        if (balance < 500000000000000n) {
          const err = new Error('ABORTED_LOW_GAS');
          err.status = 400;
          err.expose = true;
          throw err;
        }
        const units = parseUnits(amountStr, from.decimals).toString();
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
// Transaction Verification & Tap / Puzzle Endpoints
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

const TAP_COOLDOWN_MS = Number(process.env.TAP_COOLDOWN_MS || 500);
const TAP_DAILY_CAP = Number(process.env.TAP_DAILY_CAP || 1000);

async function resolveTapIdentity(req) {
  const auth = req.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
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

  return null;
}

app.post('/api/tap', safeTapLimiter, requireDb, async (req, res) => {
  try {
    const identity = await resolveTapIdentity(req);
    if (!identity) return res.status(401).json({ success: false, error: 'Valid identity proof (Wallet signature, FID, or Auth token) required.' });

    const ref = db.collection('tap_rewards').doc(identity.id);
    const result = await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      const d = snap.exists ? snap.data() : {};
      const now = Date.now();

      const lastTappedMs = d.lastTappedMs || 0;
      if (now - lastTappedMs < TAP_COOLDOWN_MS) {
        throw httpError(429, 'Cooldown active. Please wait.');
      }

      const today = dayKey();
      const tapsToday = d.tapDay === today ? d.tapsToday || 0 : 0;
      if (tapsToday >= TAP_DAILY_CAP) throw httpError(429, 'Daily tap limit reached.');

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
});

app.get('/api/user/:id', requireDb, async (req, res) => {
  try {
    const { id } = req.params;
    const snap = await db.collection('tap_rewards').doc(id).get();
    if (!snap.exists) {
      return res.json({ success: true, data: { fid: id, tapCount: 0, goldBalance: 0.0 } });
    }
    return res.json({ success: true, data: snap.data() });
  } catch (err) {
    console.error('[user-fetch] error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to fetch user data' });
  }
})

app.get('/api/leaderboard', requireDb, async (_req, res) => {
  try {
    const snap = await db.collection('tap_rewards').get();
    const leaders = [];
    snap.forEach((doc) => {
      const d = doc.data() || {};
      const gold = Number(d.goldBalance ?? 0);
      const fid = String(d.fid || doc.id || "").trim();
      const rawHandle = String(d.username || d.handle || fid).trim().replace(/^fid-(0x[a-fA-F0-9]{40})$/i, "$1");
      const cleanHandle = /^0x[a-fA-F0-9]{40}$/.test(rawHandle)
        ? `${rawHandle.slice(0, 6)}...${rawHandle.slice(-4)}`
        : /^\d+$/.test(rawHandle)
        ? `FID #${rawHandle}`
        : rawHandle;
      leaders.push({
        fid,
        handle: cleanHandle,
        gold,
        badge: gold >= 250 ? 'APEX NODE' : gold >= 50 ? 'OVERDRIVE' : 'ACTIVE SYNC',
      });
    });
    leaders.sort((a, b) => b.gold - a.gold);
    return res.json({ success: true, leaders: leaders.slice(0, 10) });
  } catch (err) {
    console.error('[leaderboard-fetch] error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to load leaderboard' });
  }
});;

// Puzzle Verification & Reward
app.post('/api/puzzle/verify', safeTapLimiter, requireDb, async (req, res) => {
  try {
    const { answer, puzzleId, walletAddress, fid } = req.body || {};
    if (!answer || typeof answer !== 'string') {
      return res.status(400).json({ success: false, error: 'Answer is required.' });
    }

    const DAILY_RIDDLES = [
      { id: 1, answer: "genesis" },
      { id: 2, answer: "gas" },
      { id: 3, answer: "private key" },
      { id: 4, answer: "smart contract" },
      { id: 5, answer: "satoshi" },
      { id: 6, answer: "hard fork" },
      { id: 7, answer: "node" },
      { id: 8, answer: "base" },
      { id: 9, answer: "wallet" },
      { id: 10, answer: "nft" }
    ];

    const targetPuzzle = DAILY_RIDDLES.find(p => p.id === Number(puzzleId));
    if (!targetPuzzle) {
      return res.status(400).json({ success: false, error: 'Invalid puzzle identifier.' });
    }

    const cleanAnswer = answer.trim().toLowerCase();
    const expectedAnswer = targetPuzzle.answer.toLowerCase();

    let isValid = cleanAnswer === expectedAnswer || cleanAnswer.includes(expectedAnswer);
    if (expectedAnswer === "node") isValid = cleanAnswer.includes("node") || cleanAnswer.includes("validator");
    else if (expectedAnswer === "private key") isValid = cleanAnswer.includes("key") || cleanAnswer.includes("private");
    else if (expectedAnswer === "smart contract") isValid = cleanAnswer.includes("contract") || cleanAnswer.includes("smart");

    if (!isValid) {
      return res.status(400).json({ success: false, error: 'Incorrect solution! Try again.' });
    }

    const userId = fid ? String(fid) : (walletAddress ? String(walletAddress).toLowerCase() : null);
    if (!userId) {
      return res.status(400).json({ success: false, error: 'Valid user identifier required.' });
    }

    const today = dayKey();
    const puzzleDocId = `puzzle_${today}_${userId}`;

    if (!(await claimDoc('puzzle_claims', puzzleDocId))) {
      return res.status(409).json({ success: false, error: "You've already solved today's puzzle!" });
    }

    const ref = db.collection('tap_rewards').doc(userId);
    const rewardAmount = 50.00;

    const result = await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      const d = snap.exists ? snap.data() : {};
      const currentBalance = d.goldBalance || 0;
      const newBalance = Math.round((currentBalance + rewardAmount) * 100) / 100;
      const tapCount = d.tapCount || 0;

      t.set(ref, {
        fid: fid ? Number(fid) : (d.fid || null),
        walletAddress: walletAddress || d.walletAddress || null,
        goldBalance: newBalance,
        tapCount,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      return { goldBalance: newBalance, tapCount };
    });

    return res.json({
      success: true,
      message: '🧩 Cipher Solved! +50.00 Sovereign Gold Added.',
      data: result
    });
  } catch (err) {
    console.error('Puzzle verification error:', err);
    return res.status(500).json({ success: false, error: err.message || 'Internal error.' });
  }
});

// ---------------------------------------------------------------------------
// Etherscan Proxy Endpoints
// ---------------------------------------------------------------------------
const ETHERSCAN_ALLOWED = new Set([
  'account:balance', 'account:tokenbalance', 'account:txlist', 'account:tokentx',
  'contract:getabi', 'contract:getsourcecode'
]);
const ETHERSCAN_CHAINS = new Set([1, 8453]);
const SAFE_EXTRA_KEYS = new Set(['page', 'offset', 'sort', 'startblock', 'endblock', 'tag']);
const SAFE_VALUE_RE = /^[\w.-]{1,40}$/;

app.post('/api/etherscan/query', safeProxyLimiter, async (req, res) => {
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
      if (!provider) return res.status(503).json({ error: 'RPC provider unavailable' });
      const wei = await provider.getBalance(address);
      return res.json({
        status: '1',
        message: 'OK (via Base RPC)',
        result: wei.toString(),
        eth: Number(formatUnits(wei, 18)).toFixed(6)
      });
    }

    if (chain === 8453 && module === 'account' && action === 'tokenbalance') {
      if (!provider) return res.status(503).json({ error: 'RPC provider unavailable' });
      const symbol = typeof extraParams?.symbol === 'string' ? extraParams.symbol.toUpperCase() : null;
      const target = contractaddress || (symbol && TOKENS[symbol]?.address) || TOKENS.USDC.address;

      const data = `0x70a08231${address.toLowerCase().replace('0x', '').padStart(64, '0')}`;
      const raw = await provider.call({ to: target, data });
      const units = BigInt(raw === '0x' ? '0x0' : raw).toString();

      const known = ADDRESS_TO_SYMBOL[target.toLowerCase()];
      const decimals = (known && TOKENS[known]?.decimals) ? TOKENS[known].decimals : 6;

      return res.json({
        status: '1',
        message: 'OK (via Base RPC)',
        contractAddress: target,
        result: units,
        formatted: known ? Number(formatUnits(units, decimals)).toFixed(2) : null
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
// MCP Query Engine
// ---------------------------------------------------------------------------
const mcpServerConfig = {
  name: 'RCS-Sovereign-MCP-Bridge',
  version: '2026.1.0',
  protocolVersion: '2025-06-18',
  capabilities: { tools: { list: true } }
};

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: Date.now(), commit: (process.env.RENDER_GIT_COMMIT || 'local').slice(0, 7) }));
app.get('/api/mcp/status', (_req, res) => res.json({ status: 'online', config: mcpServerConfig }));
app.get('/mcp/config', (_req, res) => res.json(mcpServerConfig));

app.post('/mcp/query', requireApiKey, async (req, res) => {
  const body = req.body || {};
  const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const prompt = rawPrompt.toLowerCase();

  try {
    let resultData;
    const contractAddress = process.env.CONTRACT_ADDRESS;

    if (prompt.includes('verify contract parameters') || prompt.includes('contract')) {
      let liveData = { error: 'Contract address not configured' };

      if (contractAddress && isAddress(contractAddress)) {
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

          const name = await erc20.name().catch(() => 'Unknown Token');
          const symbol = await erc20.symbol().catch(() => 'RCS');
          const decimalsRaw = await erc20.decimals().catch(() => 18);
          const decimals = Number(decimalsRaw);

          let totalSupplyFormatted = '0';
          try {
            const supply = await erc20.totalSupply();
            totalSupplyFormatted = formatUnits(supply, decimals);
          } catch {
            totalSupplyFormatted = 'Unavailable';
          }

          liveData = {
            verified: true,
            network: 'Base Mainnet',
            contractAddress,
            parameters: {
              tokenName: name,
              symbol,
              decimals,
              totalSupply: totalSupplyFormatted,
              status: 'Active on-chain'
            },
            checkedAt: new Date().toISOString()
          };
        } catch (rpcErr) {
          console.error('[RPC-ERROR]', rpcErr.message);
          liveData = { verified: false, error: 'Failed to fetch on-chain data from RPC', details: rpcErr.message };
        }
      }
      resultData = liveData;

    } else if (prompt.includes('gas') || prompt.includes('fee')) {
      const feeData = await provider.getFeeData();
      const blockNumber = await provider.getBlockNumber();

      resultData = {
        network: 'Base Mainnet',
        blockNumber,
        gasPriceGwei: formatUnits(feeData.gasPrice || 0n, 'gwei'),
        maxFeePerGasGwei: feeData.maxFeePerGas ? formatUnits(feeData.maxFeePerGas, 'gwei') : null,
        status: 'Optimal',
        checkedAt: new Date().toISOString()
      };

    } else if (prompt.includes('balance') || prompt.includes('treasury')) {
      const targetAddress = body.address || process.env.DEPLOYER_ADDRESS;

      if (!targetAddress || !isAddress(targetAddress)) {
        resultData = { error: 'Valid wallet address required ({ address: "0x..." }).' };
      } else {
        try {
          const ethBalance = await provider.getBalance(targetAddress);
          let tokenBalance = '0.0';

          if (contractAddress && isAddress(contractAddress)) {
            const erc20 = new ethers.Contract(
              contractAddress,
              ["function balanceOf(address) view returns (uint256)", "function decimals() view returns (uint8)"],
              provider
            );
            const decimals = await erc20.decimals().then(d => Number(d)).catch(() => 18);
            try {
              const rawBal = await erc20.balanceOf(targetAddress);
              tokenBalance = formatUnits(rawBal, decimals);
            } catch {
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
          console.error('[BALANCE-ERR]', innerErr.message);
          resultData = { error: 'Failed to query blockchain provider', details: innerErr.message };
        }
      }

    } else if (prompt.includes('farcaster') || prompt.includes('manifest')) {
      resultData = {
        fid: process.env.FARCASTER_FID || '3342325',
        manifestPath: '/.well-known/farcaster.json',
        domain: process.env.APP_DOMAIN || 'web3-social-connect.onrender.com',
        status: 'Active',
        corsEnabled: true
      };

    } else if (prompt.includes('transfers') || prompt.includes('events')) {
      if (contractAddress && isAddress(contractAddress)) {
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
          console.error('[EVENT-QUERY-ERR]', eventErr.message);
          resultData = { error: 'Failed to query transfer events from RPC', details: eventErr.message };
        }
      } else {
        resultData = { error: 'CONTRACT_ADDRESS not configured' };
      }

    } else if (prompt.includes('telemetry') || prompt.includes('pm2') || prompt.includes('system')) {
      resultData = {
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
        nodeVersion: process.version,
        environment: process.env.NODE_ENV || 'production',
        timestamp: new Date().toISOString()
      };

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
    console.error('[MCP-ERROR]', err.message);
    return res.status(500).json({ success: false, error: 'Internal execution error' });
  }
});

// ---------------------------------------------------------------------------
// Treasury & Invoice Management Routes
// ---------------------------------------------------------------------------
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
    const { opCents, rwaCents } = calculateSplitCents(totalCents);

    return res.json({
      success: true,
      entity: 'RCS DISTRIBUTION AND RETAIL, LLC',
      token,
      totalAmount: amount,
      allocations: {
        operationalSpend: { percentage: '70%', amount: opCents / 100, purpose: 'E-commerce fulfillment & operations' },
        realEstateReserve: { percentage: '30%', amount: rwaCents / 100, purpose: 'Sovereign treasury & RWA expansion' }
      },
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(400).json({ error: 'Invalid request' });
  }
});

app.post('/api/invoice/create', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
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
    const { opCents, rwaCents } = calculateSplitCents(amountCents);

    const result = await db.runTransaction(async (transaction) => {
      const idempRef = db.collection('idempotency_keys').doc(idempKey);
      const idempDoc = await transaction.get(idempRef);
      if (idempDoc.exists) return idempDoc.data().response;

      const counterRef = db.collection('counters').doc('invoices');
      const counterDoc = await transaction.get(counterRef);
      let nextSeq = counterDoc.exists ? (counterDoc.data().currentSeq || 0) + 1 : 1;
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
        receivingAddress: RECEIVING_ADDRESS,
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

    await logAuditEvent('INVOICE_CREATED', 'ADMIN', result.invoiceId, result, { required: true });
    return res.json(result);
  } catch (err) {
    console.error('[invoice-create] error:', err.message);
    return res.status(500).json({ success: false, error: 'Invoice creation failed' });
  }
});

app.get('/api/invoices/list', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
  try {
    const snapshot = await db.collection('invoices').orderBy('createdAt', 'desc').get();
    const invoices = [];
    snapshot.forEach((doc) => invoices.push(doc.data()));
    return res.json({ success: true, count: invoices.length, invoices });
  } catch (err) {
    console.error('[invoices-list] error:', err.message);
    return res.status(500).json({ success: false, error: 'Internal Server Error' });
  }
});

app.get('/api/invoices/public/:token', safePublicInvoiceLimiter, requireDb, async (req, res) => {
  try {
    const token = String(req.params.token || '');
    if (!/^[a-f0-9]{32}$/.test(token)) return res.status(400).json({ error: 'invalid_token' });

    const snap = await db.collection('invoices').where('publicToken', '==', token).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'not_found' });

    const inv = snap.docs[0].data();
    const settled = ['SETTLED', 'SPLIT_PENDING', 'SPLIT_EXECUTED'].includes(String(inv.status).toUpperCase());
    const iso = (ts) => (ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined);

    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' });
    return res.json({
      invoiceId: inv.invoiceId,
      clientName: inv.clientName,
      description: inv.description,
      amountDue: inv.amountDue,
      receivingAddress: inv.receivingAddress || RECEIVING_ADDRESS,
      status: settled ? 'PAID' : 'PENDING_PAYMENT',
      createdAt: iso(inv.createdAt),
      paidAt: settled ? iso(inv.paidAt) : undefined,
      txHash: settled ? inv.txHash : undefined
    });
  } catch (err) {
    console.error('[invoice-public] error:', err.message);
    return res.status(500).json({ error: 'Lookup failed' });
  }
});

app.post('/api/invoice/settle', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
  try {
    const { invoiceId, txHash } = req.body || {};
    if (typeof invoiceId !== 'string' || !/^INV-\d{4}-\d{4,}$/.test(invoiceId)) {
      return res.status(400).json({ error: 'Invalid invoiceId' });
    }
    if (typeof txHash !== 'string' || !TXHASH_RE.test(txHash)) {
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

    if (!provider) return res.status(503).json({ error: 'RPC provider unavailable' });
    const receipt = await provider.getTransactionReceipt(hash);
    if (!receipt) return res.status(404).json({ verified: false, message: 'Transaction pending or not found' });

    const latest = await provider.getBlockNumber();
    const confirmations = latest - Number(receipt.blockNumber) + 1;
    if (confirmations < MIN_CONFIRMATIONS) {
      return res.status(202).json({ verified: false, message: 'Awaiting confirmations', confirmations });
    }
    if (Number(receipt.status) !== 1) return res.status(400).json({ verified: false, reason: 'Transaction reverted' });

    const payTo = String(inv.receivingAddress || RECEIVING_ADDRESS).toLowerCase();
    const usdc = TOKENS.USDC.address.toLowerCase();

    let received = 0n;
    for (const log of receipt.logs) {
      if (String(log.address).toLowerCase() !== usdc) continue;
      if (log.topics.length !== 3 || log.topics[0] !== TRANSFER_TOPIC) continue;
      const to = ('0x' + log.topics[2].slice(26)).toLowerCase();
      if (to === payTo) received += BigInt(log.data);
    }

    const dueCents = BigInt(inv.amountCents || Math.round((inv.amountDue || 0) * 100));
    const expected = dueCents * USDC_UNITS_PER_CENT;

    if (received < expected) {
      return res.status(400).json({
        verified: false,
        reason: 'insufficient_payment',
        received: received.toString(),
        expected: expected.toString()
      });
    }

    if (!(await claimDoc('verified_txs', hash))) {
      return res.status(409).json({ verified: false, reason: 'Transaction already used' });
    }

    try {
      await db.runTransaction(async (t) => {
        const cur = await t.get(invRef);
        if (String(cur.data().status).toUpperCase() !== 'PENDING_PAYMENT') throw httpError(409, 'invoice_not_pending');
        t.update(invRef, {
          status: 'SETTLED',
          txHash: hash,
          paidCents: Number(received / USDC_UNITS_PER_CENT),
          paidAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
    } catch (err) {
      await db.collection('verified_txs').doc(hash).delete().catch(() => {});
      throw err;
    }

    await logAuditEvent('INVOICE_SETTLED', 'ADMIN', invoiceId, { txHash: hash, received: received.toString() }, { required: true });
    return res.json({ success: true, invoiceId, status: 'SETTLED', txHash: hash });
  } catch (err) {
    if (err.expose) return res.status(err.status).json({ error: err.message });
    console.error('[invoice-settle] error:', err.message);
    return res.status(500).json({ error: 'Settlement failed' });
  }
});

app.post('/api/invoice/execute-split', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
  let invoiceId = '';
  let claimed = false;
  let attempted = false;
  try {
    invoiceId = req.body?.invoiceId;
    if (typeof invoiceId !== 'string' || !/^INV-\d{4}-\d{4,}$/.test(invoiceId)) {
      return res.status(400).json({ error: 'Invalid invoiceId' });
    }
    const invRef = db.collection('invoices').doc(invoiceId);

    const inv = await db.runTransaction(async (t) => {
      const snap = await t.get(invRef);
      if (!snap.exists) throw httpError(404, 'Invoice not found');
      const d = snap.data();
      if (String(d.status).toUpperCase() !== 'SETTLED') throw httpError(409, 'invoice_not_settled');
      t.update(invRef, { status: 'SPLIT_PENDING', splitStartedAt: admin.firestore.FieldValue.serverTimestamp() });
      return d;
    });
    claimed = true;

    const rwaCents = inv.split?.rwaCents ?? Math.round((inv.splitPreview?.realEstateReserve30 || 0) * 100);
    if (!Number.isSafeInteger(rwaCents) || rwaCents <= 0) throw httpError(400, 'invalid_split_data');

    if (!SPLIT_ONCHAIN) {
      await invRef.update({
        status: 'SPLIT_EXECUTED',
        splitMode: 'LEDGER_ONLY',
        splitExecutedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      claimed = false;
      await logAuditEvent('SPLIT_EXECUTED', 'ADMIN', invoiceId, { mode: 'LEDGER_ONLY', rwaCents }, { required: true });
      return res.json({ success: true, invoiceId, mode: 'LEDGER_ONLY', status: 'SPLIT_EXECUTED' });
    }

    if (!operationalWallet) throw httpError(503, 'Signer unavailable');
    if (!ADDRESS_RE.test(RWA_RESERVE_ADDRESS)) throw httpError(503, 'RWA_RESERVE_ADDRESS not configured');

    const payTo = String(inv.receivingAddress || RECEIVING_ADDRESS).toLowerCase();
    if (operationalWallet.address.toLowerCase() !== payTo) throw httpError(409, 'signer_is_not_receiving_wallet');

    if (rwaCents / 100 > SPLIT_MAX_USDC) throw httpError(400, 'SPLIT_OUT_OF_POLICY');

    const units = BigInt(rwaCents) * USDC_UNITS_PER_CENT;
    const usdc = new ethers.Contract(TOKENS.USDC.address, ERC20_ABI, operationalWallet);

    const txHash = await withWalletLock(async ({ assertOwner }) => {
      const [eth, bal] = await Promise.all([
        operationalWallet.provider.getBalance(operationalWallet.address),
        usdc.balanceOf(operationalWallet.address)
      ]);
      if (eth < 500000000000000n) throw httpError(400, 'ABORTED_LOW_GAS');
      if (bal < units) throw httpError(400, 'INSUFFICIENT_USDC');
      await assertOwner();
      attempted = true;
      const tx = await usdc.transfer(RWA_RESERVE_ADDRESS, units);
      await invRef.update({ splitTxHash: tx.hash }).catch((e) => console.error('[split] could not record tx hash:', e.message));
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
      await logAuditEvent('SPLIT_EXECUTED', 'ADMIN', invoiceId, { mode: 'ONCHAIN', rwaCents, txHash }, { required: true });
      return res.json({ success: true, invoiceId, mode: 'ONCHAIN', status: 'SPLIT_EXECUTED', txHash });
    }

    return res.status(202).json({
      success: false,
      invoiceId,
      txHash,
      message: 'Split transaction submitted but not confirmed. Check BaseScan.'
    });
  } catch (err) {
    if (claimed && !attempted) {
      await db.collection('invoices').doc(invoiceId).update({ status: 'SETTLED' }).catch(() => {});
    }
    if (err.name === 'LockTimeoutError') {
      res.set('Retry-After', '5');
      return res.status(503).json({ error: 'Busy, retry shortly' });
    }
    if (err.expose) return res.status(err.status).json({ error: err.message });
    console.error('[invoice-split] error:', err.message);
    return res.status(500).json({ error: 'Split failed' });
  }
});

app.get('/api/treasury/export/csv', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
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
});

app.get('/api/treasury/summary', safeAdminLimiter, requireAdminKey, requireDb, async (req, res) => {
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
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.post('/api/fulfill-mint', requireApiKey, requireDb, async (req, res) => {
  try {
    const { recipientAddress, amountInEther, sessionId: customSessionId } = req.body || {};
    if (!recipientAddress || !isAddress(recipientAddress)) {
      return res.status(400).json({ error: 'Valid recipientAddress required' });
    }
    if (!operationalWallet) {
      return res.status(503).json({ error: 'Signer unavailable' });
    }

    const amountStr = String(amountInEther ?? '0.01');
    if (!/^\d{1,3}(\.\d{1,18})?$/.test(amountStr) || !(Number(amountStr) > 0) || Number(amountStr) > FULFILL_MAX_ETH) {
      return res.status(400).json({ error: 'AMOUNT_OUT_OF_POLICY', maxEther: FULFILL_MAX_ETH });
    }

    const sessionId = customSessionId ? String(customSessionId).slice(0, 100) : crypto.randomUUID();

    const txHash = await withWalletLock(async ({ assertOwner }) => {
      await assertOwner();
      const nonce = await operationalWallet.getNonce('pending');
      const tx = await operationalWallet.sendTransaction({
        to: recipientAddress,
        value: parseUnits(amountStr, 18),
        nonce
      });
      return tx.hash;
    });

    await logAuditEvent('FULFILL_MINT', 'API_USER', sessionId, { recipientAddress, amountStr, txHash }, { required: true });
    return res.json({ success: true, sessionId, txHash });
  } catch (err) {
    if (err.name === 'LockTimeoutError') {
      res.set('Retry-After', '5');
      return res.status(503).json({ error: 'Service temporarily unavailable due to lock contention', retryAfterSeconds: 5 });
    }
    console.error('[fulfill-mint] error:', err.message);
    return res.status(500).json({ error: 'Fulfillment failed' });
  }
});

app.get('/invoice', (_req, res) => {
  res.set({ 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' });
  res.sendFile(path.join(__dirname, 'public', 'client-invoice.html'));
});

// ---------------------------------------------------------------------------
// Gemini AI & Farcaster Cast Integrations
// ---------------------------------------------------------------------------
const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL_ID = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const ai = geminiApiKey && typeof GoogleGenAI !== 'undefined' ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

if (!ai) {
  console.warn('[gemini] GEMINI_API_KEY is not set or GoogleGenAI unavailable.');
}

async function generateWithRetryAndFallback(primaryModel, contents, config) {
  const candidates = [...new Set([primaryModel, 'gemini-3.8-flash', 'gemini-3.5-flash-lite'])];
  const retryable = /\b(429|500|502|503|504|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|capacity)\b/i;
  const maxAttempts = 3;
  let lastError = null;

  for (const activeModel of candidates) {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model: activeModel,
          contents,
          ...(config ? { config } : {})
        });
        return { response, usedModel: activeModel };
      } catch (err) {
        lastError = err;
        const msg = String(err?.message || err || '');
        if (!retryable.test(msg)) {
          throw err;
        }
        if (attempt < maxAttempts) {
          const delayMs = 1500 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 500);
          console.warn(`[gemini] Transient error on ${activeModel} (attempt ${attempt}/${maxAttempts}), retrying in ${delayMs}ms: ${msg}`);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }
    console.warn(`[gemini] Exhausted retries on ${activeModel}, trying next model...`);
  }

  throw lastError || new Error('All Gemini models failed');
}

app.post('/api/ai/generate', safeGlobalLimiter, async (req, res) => {
  try {
    if (!ai) return res.status(503).json({ error: 'AI service not configured on server' });

    const { prompt, systemInstruction, history } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'Valid prompt string is required' });
    }

    const turns = Array.isArray(history)
      ? history
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant' || m.role === 'bot') && typeof m.text === 'string' && m.text.trim())
          .slice(-8)
          .map((m) => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.text.trim() }]
          }))
      : [];

    const contents = [...turns, { role: 'user', parts: [{ text: prompt.trim() }] }];
    const config = systemInstruction && typeof systemInstruction === 'string'
      ? { systemInstruction: systemInstruction.trim() }
      : undefined;

    const { response, usedModel } = await generateWithRetryAndFallback(GEMINI_MODEL_ID, contents, config);

    return res.json({
      success: true,
      text: response.text,
      model: usedModel
    });
  } catch (err) {
    console.error('[gemini] generation error:', err.message);
    return res.status(500).json({ error: 'Failed to generate AI response', details: err.message });
  }
});

app.post('/api/farcaster/cast', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token || token !== process.env.MCP_API_KEY) {
      return res.status(401).json({ success: false, error: 'Unauthorized MCP token.' });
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
          text,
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
      console.warn('⚠️ [farcaster-sim] NEYNAR_API_KEY or FARCASTER_SIGNER_UUID missing. Simulating cast.');
      return res.json({ success: true, live: false, simulated: true });
    }
  } catch (err) {
    console.error('[farcaster-cast] Error publishing cast:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to publish cast.', details: err.message });
  }
});

app.post('/api/notifications/register', requireDb, async (req, res) => {
  try {
    const { fid, notificationDetails } = req.body || {};
    if (!fid) return res.status(400).json({ success: false, error: 'FID is required.' });
    if (!notificationDetails || !notificationDetails.token || !notificationDetails.url) {
      return res.status(400).json({ success: false, error: 'Valid notificationDetails required.' });
    }

    const userId = String(fid);
    const payload = {
      fid: userId,
      token: notificationDetails.token,
      url: notificationDetails.url,
      enabled: true,
      updatedAt: new Date().toISOString()
    };
    await Promise.all([
      db.collection('farcaster_notifications').doc(userId).set(payload, { merge: true }),
      db.collection('farcaster_tokens').doc(userId).set(payload, { merge: true })
    ]);

    return res.json({ success: true, message: '🔔 Notifications successfully registered!' });
  } catch (err) {
    console.error('[notifications] registration error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to register notification token.' });
  }
});

// ---------------------------------------------------------------------------
// Error Handlers & Server Listen
// ---------------------------------------------------------------------------
registerMerchRoutes(app, { getPayPalAccessToken, paypalBase: PAYPAL_API_BASE, getPrintfulToken });
const servePolicy = (file) => (_req, res, next) => {
  res.sendFile(path.resolve(__dirname, 'public', file), (err) => {
    if (err && !res.headersSent) next(err);
  });
};
app.get('/refund.html', servePolicy('refund.html'));
app.get('/privacy.html', servePolicy('privacy.html'));
app.get('/terms.html', servePolicy('terms.html'));
app.get('/shipping.html', servePolicy('shipping.html'));
app.get("/.well-known/ard.json", (_req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.type("application/json").json({
    specVersion: "1.0",
    name: "Gemini DApp Companion",
    description: "Web3 social companion, developer digital hub, and interactive WebGL fleet simulator built by RCS DISTRIBUTION AND RETAIL, LLC.",
    url: "https://web3-social-connect.onrender.com/",
    provider: {
      name: "RCS DISTRIBUTION AND RETAIL, LLC",
      url: "https://web3-social-connect.onrender.com/"
    },
    entries: [
      {
        identifier: "urn:air:rcs-distribution:digital-hub:catalog",
        name: "RCS Digital Hub",
        displayName: "RCS Digital Hub",
        type: "text/html",
        mediaType: "text/html",
        url: "https://web3-social-connect.onrender.com/digital.html",
        description: "One-time downloadable developer and creator starter kits.",
        representativeQueries: [
          "RCS Digital Hub starter kits",
          "developer digital downloads",
          "Gemini DApp Companion store"
        ]
      },
      {
        identifier: "urn:air:rcs-distribution:sovereign-corridor-webgl:webapp",
        name: "Sovereign Corridor WebGL Simulator",
        displayName: "Sovereign Corridor WebGL Simulator",
        type: "text/html",
        mediaType: "text/html",
        url: "https://web3-social-connect.web.app/game/",
        description: "Interactive browser-based WebGL demonstration and educational simulator.",
        representativeQueries: [
          "Sovereign Corridor WebGL simulator",
          "3D decentralized network demo",
          "browser WebGL fleet simulator"
        ]
      },
      {
        identifier: "urn:air:rcs-distribution:farcaster-manifest:manifest",
        name: "Farcaster Mini App Manifest",
        displayName: "Farcaster Mini App Manifest",
        type: "application/json",
        mediaType: "application/json",
        url: "https://web3-social-connect.onrender.com/.well-known/farcaster.json",
        description: "Farcaster Frame and Mini App configuration.",
        representativeQueries: [
          "Farcaster Mini App manifest",
          "Gemini DApp Companion frame config",
          "Base Mini App metadata"
        ]
      }
    ]
  });
});

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) console.error('[server] unhandled error:', err?.message || err);
  const message = status < 500 && (err.expose || err.type?.startsWith('entity.'))
    ? (err.type === 'entity.parse.failed' ? 'Invalid JSON' : err.message)
    : 'Internal Server Error';
  res.status(status).json({ error: message });
});

export default app;

if (!process.env.FUNCTION_TARGET || process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`🚀 Sovereign backend active and listening on port ${PORT}`);
  });
}
