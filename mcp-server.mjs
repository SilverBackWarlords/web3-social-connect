import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { ethers } from 'ethers';
import Stripe from 'stripe';
import { globalLimiter, strictLimiter } from './middleware/rateLimiter.js';

dotenv.config();

const app = express();
app.set('trust proxy', 1);

// -------------------------------------------------------------
// CORS MIDDLEWARE (Must be at the very top of the stack)
// -------------------------------------------------------------
app.use(cors({
  origin: [
    'https://web3-social-connect.web.app',
    'https://web3-social-connect.firebaseapp.com',
    'http://localhost:3000',
    'http://localhost:5173'
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Payment-Proof'],
  credentials: true
}));

// Handle preflight OPTIONS requests explicitly across all routes
app.options('*', cors());

// -------------------------------------------------------------
// CONFIGURATION & CONSTANTS
// -------------------------------------------------------------
const PORT = process.env.PORT || 3000;
const ENABLE_ONCHAIN = process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true';
const PAYEE_WALLET = (process.env.PAYEE_WALLET || '0x95685cc5134F04b4C7eF7372E85D52416b89e5dC').toLowerCase();
const RPC_URL = process.env.RPC_URL || 'https://mainnet.base.org';
const RELAYER_KEY = process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY;
const NARA_API_KEY = process.env.NARA_API_KEY;

// Stripe Client Setup
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
const STRIPE_DAILY_CAP_USD = parseFloat(process.env.STRIPE_DAILY_CAP_USD || 20000);

// Base Mainnet USDC Contract & EIP-712 / EIP-3009 Domain
const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const USDC_DOMAIN = {
  name: 'USD Coin',
  version: '2',
  chainId: 8453,
  verifyingContract: USDC_ADDRESS
};

const EIP3009_TYPES = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' }
  ]
};

const USDC_ABI = parseAbi([
  'function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s) external'
]);

const JsonRpcProvider = ethers.JsonRpcProvider || ethers.providers?.JsonRpcProvider;
const provider = new JsonRpcProvider(RPC_URL);

const MAX_CACHE_SIZE = 10000;
const usedTxHashes = new Set();

const addTxHashToCache = (hash) => {
  if (usedTxHashes.size >= MAX_CACHE_SIZE) {
    const oldestHash = usedTxHashes.values().next().value;
    usedTxHashes.delete(oldestHash);
  }
  usedTxHashes.add(hash);
};

// -------------------------------------------------------------
// CORPORATE TREASURY WATERFALL (70 / 15 / 15 Split)
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// -------------------------------------------------------------
function calculateTreasurySplit(amount) {
  const total = typeof amount === 'bigint' ? amount : BigInt(amount || 0);
  const operationalShare = (total * 70n) / 100n;
  const livingQuartersShare = (total * 15n) / 100n;
  const rwaReserveShare = total - operationalShare - livingQuartersShare;

  return {
    totalIncoming: total.toString(),
    allocations: {
      operationalSpend_70: operationalShare.toString(),
      livingQuarters_15: livingQuartersShare.toString(),
      rwaReserve_15: rwaReserveShare.toString()
    }
  };
}

// -------------------------------------------------------------
// STRIPE WEBHOOK ROUTE (Uses express.raw parser specifically)
// -------------------------------------------------------------
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    if (endpointSecret && endpointSecret !== 'whsec_your_stripe_webhook_secret_here') {
      event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    } else {
      event = JSON.parse(req.body.toString());
    }
  } catch (err) {
    console.error(`❌ Stripe Webhook Signature Verification Failed:`, err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'payout.paid' || event.type === 'charge.succeeded') {
    const dataObject = event.data.object;
    const amountInCents = dataObject.amount || dataObject.amount_received || 0;
    const amountInDollars = amountInCents / 100;

    if (amountInDollars > STRIPE_DAILY_CAP_USD) {
      console.warn(`⚠️ Warning: Payout of $${amountInDollars} exceeds daily cap ($${STRIPE_DAILY_CAP_USD}).`);
    }

    const baseUnits = BigInt(amountInCents) * 10000n;
    const waterfallSplit = calculateTreasurySplit(baseUnits);

    console.log(`💵 [STRIPE FIAT INGESTION] Processed $${amountInDollars} USD payout.`);
    console.log(`📊 Waterfall Distribution Applied:`, waterfallSplit.allocations);
  }

  res.json({ received: true });
});

// -------------------------------------------------------------
// GENERAL MIDDLEWARE (JSON parsing & rate limiters)
// -------------------------------------------------------------
app.use(express.json());

app.use('/api/', globalLimiter);
app.use('/mcp/', strictLimiter);

// -------------------------------------------------------------
// VIEM CLIENT SETUP
// -------------------------------------------------------------
const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });
let relayerAccount;
let walletClient;

if (ENABLE_ONCHAIN) {
  if (!RELAYER_KEY) {
    console.error('❌ ON-CHAIN SETTLEMENT ENABLED but no RELAYER_PRIVATE_KEY found!');
  } else {
    try {
      relayerAccount = privateKeyToAccount(RELAYER_KEY);
      walletClient = createWalletClient({ account: relayerAccount, chain: base, transport: http(RPC_URL) });
      console.log(`⚡ [ON-CHAIN SETTLEMENT ENABLED] Relayer: ${relayerAccount.address}`);
    } catch (err) {
      console.error('❌ Relayer init error:', err.message);
    }
  }
}

// -------------------------------------------------------------
// STRIPE CHECKOUT SESSION CREATION ROUTE
// -------------------------------------------------------------
app.post('/api/create-checkout-session', async (req, res) => {
  try {
    const { itemName, amountInCents, productKey, walletAddress } = req.body;
    let unitAmount = amountInCents || 7500;
    let productName = itemName || 'Sovereign Hub Item';

    if (productKey === 'sentinel') { unitAmount = 2500; productName = 'Sentinel Init'; }
    if (productKey === 'blueprint') { unitAmount = 4900; productName = 'Digital Blueprint'; }
    if (productKey === 'fleet') { unitAmount = 10000; productName = 'Fleet Node'; }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: productName },
          unit_amount: unitAmount,
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `https://web3-social-connect.web.app/?success=true&wallet=${walletAddress || ''}`,
      cancel_url: `https://web3-social-connect.web.app/?canceled=true`,
    });

    res.json({ success: true, url: session.url });
  } catch (err) {
    console.error('❌ Stripe Checkout Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// LIVE NARA CATALOG PROXY ROUTE
// -------------------------------------------------------------
app.get('/api/nara', async (req, res) => {
  const queryTerm = req.query.q || 'RG 75';
  try {
    const naraUrl = `https://catalog.archives.gov/api/v2/records/search?q=${encodeURIComponent(queryTerm)}`;
    const naraRes = await fetch(naraUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': NARA_API_KEY || ''
      }
    });

    if (!naraRes.ok) {
      throw new Error(`NARA API failed with status ${naraRes.status}`);
    }

    const naraData = await naraRes.json();
    const hits = naraData.opaResponse?.fatDoc?.hits || 0;

    res.json({
      success: true,
      query: queryTerm,
      hits,
      records: naraData.opaResponse?.fatDoc?.doc || []
    });
  } catch (err) {
    console.error('❌ NARA Proxy Error:', err);
    res.status(500).json({ success: false, hits: 0, records: [], error: err.message });
  }
});

app.get('/mcp/nara', async (req, res) => {
  const queryTerm = req.query.q || 'RG 75';
  try {
    const naraUrl = `https://catalog.archives.gov/api/v2/records/search?q=${encodeURIComponent(queryTerm)}`;
    const naraRes = await fetch(naraUrl, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', 'x-api-key': NARA_API_KEY || '' }
    });
    const naraData = await naraRes.json();
    res.json({
      status: 'SUCCESS',
      query: queryTerm,
      provenance: {
        recordGroup: queryTerm,
        agency: 'NARA Federal Archive',
        hits: naraData.opaResponse?.fatDoc?.hits || 0,
        status: 'VERIFIED_RECORD',
        easAttestReady: true
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', error: err.message });
  }
});

// -------------------------------------------------------------
// HEALTH & UTILITY ROUTES
// -------------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'mcp-server',
    port: PORT,
    payeeWallet: PAYEE_WALLET,
    onchainSettlement: ENABLE_ONCHAIN,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/mcp/status', (req, res) => {
  res.json({
    status: 'online',
    agent: 'RCS Sovereign MCP Server',
    bridgeUrl: process.env.BRIDGE_URL || `http://localhost:${PORT}`,
    paywallEnabled: true,
    supportedTokens: ['USDC-BASE'],
    config: { name: 'RCS-Sovereign-MCP-Bridge', version: '2026.1.0' }
  });
});

// -------------------------------------------------------------
// SERVER INITIALIZATION
// -------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 [MCP SERVER ACTIVE] Listening on port ${PORT}`);
});
