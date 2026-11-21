import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createPublicClient, createWalletClient, http, parseAbi, formatUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { ethers } from 'ethers';
import { globalLimiter, strictLimiter } from './middleware/rateLimiter.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

// -------------------------------------------------------------
// CONFIGURATION & ENV CONSTANTS
// -------------------------------------------------------------
const PORT = process.env.PORT || 3000;
const ENABLE_ONCHAIN = process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true';
const PAYEE_WALLET = process.env.PAYEE_WALLET;
const RPC_URL = process.env.RPC_URL || 'https://mainnet.base.org';
const RELAYER_KEY = process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY;

const SOVEREIGN_CONTRACT_ADDRESS =
  process.env.SOVEREIGN_CONTRACT_ADDRESS || '0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A';
const MINI_APP_FID = Number(process.env.MINI_APP_FID || 3342325);
const CORPORATE_ENTITY = process.env.CORPORATE_ENTITY || 'RCS DISTRIBUTION AND RETAIL, LLC';
const DUNS_NUMBER = process.env.DUNS_NUMBER || '';
const ACTIVE_CHECKOUT_RAILS = ['google_pay', 'paypal_business', 'base_l2_onchain'];

// Base Mainnet USDC Contract & EIP-712 / EIP-3009 Domain
const USDC_ADDRESS = process.env.USDC_ADDRESS || '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const USDC_DOMAIN = {
  name: 'USD Coin',
  version: '2',
  chainId: base.id,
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
  'function balanceOf(address account) view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s) external'
]);

const SOVEREIGN_ABI = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)'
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
// -------------------------------------------------------------
function calculateTreasurySplit(amount) {
  const total = typeof amount === 'bigint' ? amount : BigInt(amount || 0);
  const operationalShare = (total * 70n) / 100n;
  const livingQuartersShare = (total * 15n) / 100n;
  const rwaReserveShare = total - operationalShare - livingQuartersShare;

  return {
    entity: CORPORATE_ENTITY,
    dunsNumber: DUNS_NUMBER || null,
    totalIncoming: total.toString(),
    allocations: {
      operationalSpend_70: operationalShare.toString(),
      livingQuarters_15: livingQuartersShare.toString(),
      rwaReserve_15: rwaReserveShare.toString()
    }
  };
}

// -------------------------------------------------------------
// GENERAL MIDDLEWARE (JSON parsing & rate limiters)
// -------------------------------------------------------------
app.use(express.json());

app.use('/api/', globalLimiter);
app.use('/mcp/', strictLimiter);

// -------------------------------------------------------------
// VIEM CLIENT SETUP (BASE MAINNET)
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
// CONTRACT, TREASURY & DAILY OPS ROUTES
// -------------------------------------------------------------
app.get('/api/contract/info', async (req, res) => {
  try {
    const [blockNumber, usdcRawBalance, tokenRawBalance] = await Promise.all([
      publicClient.getBlockNumber(),
      PAYEE_WALLET
        ? publicClient.readContract({
            address: USDC_ADDRESS,
            abi: USDC_ABI,
            functionName: 'balanceOf',
            args: [PAYEE_WALLET]
          })
        : Promise.resolve(0n),
      PAYEE_WALLET
        ? publicClient
            .readContract({
              address: SOVEREIGN_CONTRACT_ADDRESS,
              abi: SOVEREIGN_ABI,
              functionName: 'balanceOf',
              args: [PAYEE_WALLET]
            })
            .catch(() => 0n)
        : Promise.resolve(0n)
    ]);

    res.json({
      success: true,
      network: 'base-mainnet',
      chainId: base.id,
      blockNumber: blockNumber.toString(),
      miniAppFid: MINI_APP_FID,
      sovereignContract: SOVEREIGN_CONTRACT_ADDRESS,
      payeeWalletConfigured: Boolean(PAYEE_WALLET),
      usdc: {
        address: USDC_ADDRESS,
        domain: USDC_DOMAIN,
        types: EIP3009_TYPES,
        payeeBalanceFormatted: PAYEE_WALLET ? formatUnits(usdcRawBalance, 6) : null
      },
      sovereignTokenBalanceRaw: PAYEE_WALLET ? tokenRawBalance.toString() : null,
      checkoutRails: ACTIVE_CHECKOUT_RAILS,
      treasurySplit: { operationalSpend: 70, livingQuarters: 15, rwaReserve: 15 }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/treasury/split', (req, res) => {
  try {
    const { amountBaseUnits, amountUsd, decimals = 6 } = req.body || {};
    let totalUnits;

    if (amountBaseUnits !== undefined) {
      totalUnits = BigInt(amountBaseUnits);
    } else if (amountUsd !== undefined) {
      const parsedUsd = Number(amountUsd);
      if (!Number.isFinite(parsedUsd) || parsedUsd < 0) {
        return res.status(400).json({ success: false, error: 'Invalid amountUsd' });
      }
      const scale = 10n ** BigInt(decimals);
      totalUnits = BigInt(Math.round(parsedUsd * Number(scale)));
    } else {
      return res.status(400).json({ success: false, error: 'Provide amountBaseUnits or amountUsd' });
    }

    res.json({ success: true, ...calculateTreasurySplit(totalUnits) });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.get('/api/ops/health', (req, res) => {
  const diskStat = fs.statSync(__dirname);
  const logExists = fs.existsSync(path.resolve(__dirname, 'cron_farcaster.log'));
  const draftExists = fs.existsSync(path.resolve(__dirname, 'drafts/latest-blogger-post.html'));

  res.json({
    success: true,
    workspace: __dirname,
    diskBlockSize: diskStat.blksize,
    envPresence: {
      payeeWallet: Boolean(process.env.PAYEE_WALLET),
      dunsNumber: Boolean(process.env.DUNS_NUMBER),
      geminiApiKey: Boolean(process.env.GEMINI_API_KEY),
      bloggerTokenJson: Boolean(process.env.BLOGGER_TOKEN_JSON),
      neynarApiKey: Boolean(process.env.NEYNAR_API_KEY),
      farcasterSignerUuid: Boolean(process.env.FARCASTER_SIGNER_UUID),
      ga4MeasurementId: Boolean(process.env.GA4_MEASUREMENT_ID),
      googleMeasurementApiKey: Boolean(process.env.GOOGLE_MEASUREMENT_API_KEY),
      ga4PropertyId: Boolean(process.env.GA4_PROPERTY_ID)
    },
    artifacts: {
      cronFarcasterLog: logExists,
      latestBloggerDraft: draftExists
    },
    cachedTxHashes: usedTxHashes.size
  });
});

app.post('/api/ops/fixes', (req, res) => {
  try {
    const { note, area = 'general' } = req.body || {};
    if (!note || typeof note !== 'string' || !note.trim()) {
      return res.status(400).json({ success: false, error: 'Note text is required' });
    }

    const notesDir = path.resolve(__dirname, 'notes');
    const fixesPath = path.join(notesDir, 'daily-fixes.md');
    fs.mkdirSync(notesDir, { recursive: true });

    const entry = `- **${new Date().toISOString()}** [\`${area}\`]: ${note.trim()}\n`;
    fs.appendFileSync(fixesPath, entry, 'utf8');

    res.json({ success: true, recorded: entry.trim(), path: 'notes/daily-fixes.md' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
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
    sovereignContract: SOVEREIGN_CONTRACT_ADDRESS,
    payeeWalletConfigured: Boolean(PAYEE_WALLET),
    onchainSettlement: ENABLE_ONCHAIN,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/mcp/status', (req, res) => {
  res.json({
    status: 'online',
    agent: 'RCS Sovereign MCP Server',
    entity: CORPORATE_ENTITY,
    dunsNumberConfigured: Boolean(DUNS_NUMBER),
    sovereignContract: SOVEREIGN_CONTRACT_ADDRESS,
    miniAppFid: MINI_APP_FID,
    bridgeUrl: process.env.BRIDGE_URL || `http://localhost:${PORT}`,
    paywallEnabled: true,
    supportedTokens: ['USDC-BASE', 'RCS-SOVEREIGN-CONNECT'],
    checkoutRails: ACTIVE_CHECKOUT_RAILS,
    config: { name: 'RCS-Sovereign-MCP-Bridge', version: '2026.2.1' }
  });
});

// -------------------------------------------------------------
// SERVER INITIALIZATION
// -------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 [MCP SERVER ACTIVE] Listening on port ${PORT} | Contract: ${SOVEREIGN_CONTRACT_ADDRESS}`);
});
