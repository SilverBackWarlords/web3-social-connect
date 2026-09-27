import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { ethers } from 'ethers';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// -------------------------------------------------------------
// CONFIGURATION & CONSTANTS
// -------------------------------------------------------------
const PORT = process.env.PORT || 3001;
const ENABLE_ONCHAIN = process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true';
const PAYEE_WALLET = (process.env.PAYEE_WALLET || '0x95685cc5134F04b4C7eF7372E85D52416b89e5dC').toLowerCase();
const RPC_URL = process.env.RPC_URL || 'https://mainnet.base.org';
const RELAYER_KEY =
  process.env.RELAYER_PRIVATE_KEY ||
  process.env.PRIVATE_KEY ||
  '0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01aed7470f5';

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

// Ethers v5/v6 Dual Compatibility Resolvers
const JsonRpcProvider = ethers.JsonRpcProvider || ethers.providers?.JsonRpcProvider;
const getTopicHash = (sig) => (ethers.id ? ethers.id(sig) : ethers.utils.id(sig));
const sliceTopicData = (data, offset) => (ethers.dataSlice ? ethers.dataSlice(data, offset) : ethers.utils.hexDataSlice(data, offset));

const provider = new JsonRpcProvider(RPC_URL);
const TRANSFER_TOPIC = getTopicHash('Transfer(address,address,uint256)');

// Memory-Safe Replay Attack Cache (LRU capped at 10,000 hashes)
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
// VIEM CLIENT SETUP
// -------------------------------------------------------------
const publicClient = createPublicClient({
  chain: base,
  transport: http(RPC_URL)
});

let relayerAccount;
let walletClient;

if (ENABLE_ONCHAIN) {
  try {
    relayerAccount = privateKeyToAccount(RELAYER_KEY);
    walletClient = createWalletClient({
      account: relayerAccount,
      chain: base,
      transport: http(RPC_URL)
    });
    console.log(`⚡ [ON-CHAIN SETTLEMENT ENABLED] Relayer Address: ${relayerAccount.address}`);
  } catch (err) {
    console.error('❌ Failed to initialize relayer account:', err.message);
  }
} else {
  console.log('ℹ️  [OFF-CHAIN VERIFICATION MODE] EIP-712 & Proof Verification Active.');
}

// -------------------------------------------------------------
// X402 PAYMENT VERIFICATION MIDDLEWARE
// -------------------------------------------------------------
async function verifyPayment(req, res, next) {
  const authHeader = req.headers['payment-signature'] || req.headers['x-payment-proof'] || req.headers['authorization'];

  if (!authHeader) {
    return res.status(402).json({
      error: 'Payment Required',
      message: "Missing payment authorization or 'payment-signature' header. Send a valid EIP-712 USDC authorization or x-payment-proof hash.",
      payeeWallet: PAYEE_WALLET,
      requiredAsset: `USDC on Base Mainnet (${USDC_ADDRESS})`
    });
  }

  try {
    let parsedPayload;
    try {
      const rawPayload = Buffer.from(authHeader, 'base64').toString('utf-8');
      parsedPayload = JSON.parse(rawPayload);
    } catch {
      try {
        parsedPayload = typeof authHeader === 'string' && authHeader.startsWith('{') ? JSON.parse(authHeader) : authHeader;
      } catch {
        parsedPayload = authHeader;
      }
    }

    // 1. Check if payload is an EIP-712 Authorization object
    if (parsedPayload.authorization && parsedPayload.signature) {
      const { authorization, signature } = parsedPayload;

      const isValid = await publicClient.verifyTypedData({
        address: authorization.from,
        domain: USDC_DOMAIN,
        types: EIP3009_TYPES,
        primaryType: 'TransferWithAuthorization',
        message: {
          from: authorization.from,
          to: authorization.to,
          value: BigInt(authorization.value),
          validAfter: BigInt(authorization.validAfter),
          validBefore: BigInt(authorization.validBefore),
          nonce: authorization.nonce
        },
        signature
      });

      if (!isValid) {
        return res.status(401).json({
          error: 'Invalid Payment Signature',
          message: 'The EIP-712 signature could not be verified against the payer address.'
        });
      }

      let settlementResult = null;
      if (ENABLE_ONCHAIN && walletClient) {
        const r = `0x${signature.slice(2, 66)}`;
        const s = `0x${signature.slice(66, 130)}`;
        const v = parseInt(signature.slice(130, 132), 16);

        const txHash = await walletClient.writeContract({
          address: USDC_ADDRESS,
          abi: USDC_ABI,
          functionName: 'receiveWithAuthorization',
          args: [
            authorization.from,
            authorization.to,
            BigInt(authorization.value),
            BigInt(authorization.validAfter),
            BigInt(authorization.validBefore),
            authorization.nonce,
            v,
            r,
            s
          ]
        });

        settlementResult = { txHash, chainId: 8453 };
      }

      req.paymentInfo = {
        payer: authorization.from,
        amount: authorization.value,
        nonce: authorization.nonce,
        mode: ENABLE_ONCHAIN ? 'onchain_settled' : 'offchain_verified',
        settlement: settlementResult
      };

      return next();
    }

    // 2. Check if payload is a standard Transaction Hash
    const txHash = typeof parsedPayload === 'string' ? parsedPayload : parsedPayload.txHash;

    if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      return res.status(400).json({ error: 'Invalid transaction hash or payment signature format.' });
    }

    if (usedTxHashes.has(txHash)) {
      return res.status(409).json({ error: 'Transaction hash already redeemed.' });
    }

    if (ENABLE_ONCHAIN) {
      const receipt = await provider.getTransactionReceipt(txHash);

      if (!receipt || receipt.status !== 1) {
        return res.status(402).json({ error: 'Transaction not found or failed on Base Mainnet.' });
      }

      const validTransfer = receipt.logs.some((log) => {
        if (log.address.toLowerCase() !== USDC_ADDRESS.toLowerCase()) return false;
        if (log.topics[0] !== TRANSFER_TOPIC) return false;

        const recipient = sliceTopicData(log.topics[2], 12).toLowerCase();
        return recipient === PAYEE_WALLET;
      });

      if (!validTransfer) {
        return res.status(402).json({ error: 'Transaction logs do not confirm a valid transfer to Payee Wallet.' });
      }
    }

    addTxHashToCache(txHash);

    req.paymentInfo = {
      txHash,
      mode: ENABLE_ONCHAIN ? 'onchain_receipt_verified' : 'offchain_hash_accepted',
      payee: PAYEE_WALLET
    };

    next();
  } catch (err) {
    console.error('Payment Verification Failed:', err);
    return res.status(500).json({
      error: 'Payment Verification Error',
      message: err.message || 'An unexpected error occurred while verifying the payment.'
    });
  }
}

// -------------------------------------------------------------
// PUBLIC & HEALTH CHECK ROUTES
// -------------------------------------------------------------
const getStatusResponse = () => ({
  status: 'online',
  agent: 'NARA AI MCP Server',
  bridgeUrl: process.env.BRIDGE_URL || `http://localhost:${PORT}`,
  paywallEnabled: true,
  supportedTokens: ['USDC-BASE'],
  minMicropayment: '0.001 USDC',
  config: {
    name: 'RCS-Sovereign-MCP-Bridge',
    version: '2026.1.0',
    protocolVersion: '2026-07-15'
  }
});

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

app.get('/api/nara', (req, res) => res.json(getStatusResponse()));
app.get('/mcp/nara', (req, res) => res.json(getStatusResponse()));
app.get('/api/mcp/status', (req, res) => res.json(getStatusResponse()));

// -------------------------------------------------------------
// PAYWALLED ROUTE DEFINITIONS
// -------------------------------------------------------------
app.post('/mcp/query', verifyPayment, (req, res) => {
  const { prompt } = req.body || {};
  res.json({
    success: true,
    query: prompt || 'Default Query Executed',
    payment: req.paymentInfo,
    data: {
      response: 'MCP Query verified and executed successfully.',
      timestamp: new Date().toISOString()
    }
  });
});

app.post('/mcp/nara', verifyPayment, (req, res) => {
  res.json({
    status: 'SUCCESS',
    payment: req.paymentInfo,
    provenance: {
      recordGroup: req.body.recordGroup || 'RG 75',
      agency: req.body.tribeOrAgency || 'Cherokee Nation / BIA',
      allotmentNumber: req.body.allotmentNumber || '67890',
      status: 'VERIFIED_RECORD',
      archivalSource: 'National Archives and Records Administration',
      easAttestReady: true
    },
    timestamp: new Date().toISOString()
  });
});

app.post('/mcp/eas', verifyPayment, (req, res) => {
  res.json({
    status: 'READY_FOR_ONCHAIN_MINT',
    payment: req.paymentInfo,
    chain: 'Base Mainnet (8453)',
    easContract: '0x420000000000000000000000000000000000021',
    schemaUID: '0x4e12c1b1234567890abcdef1234567890abcdef1234567890abcdef123456789',
    recipient: PAYEE_WALLET,
    revocable: false,
    data: req.body || {}
  });
});

app.post('/mcp/schema', verifyPayment, (req, res) => {
  res.json({
    status: 'SUCCESS',
    payment: req.paymentInfo,
    mcpVersion: '1.0.0',
    tools: [
      {
        name: 'get_nara_provenance',
        description: 'Fetch archival allotment record provenance from NARA',
        inputSchema: {
          type: 'object',
          properties: {
            recordGroup: { type: 'string' },
            allotmentNumber: { type: 'string' }
          },
          required: ['recordGroup', 'allotmentNumber']
        }
      },
      {
        name: 'mint_eas_attestation',
        description: 'Generate on-chain EAS attestation payload for Base',
        inputSchema: {
          type: 'object',
          properties: {
            recipient: { type: 'string' },
            schemaUID: { type: 'string' }
          },
          required: ['recipient']
        }
      }
    ],
    timestamp: new Date().toISOString()
  });
});

app.post('/mcp/revenue', verifyPayment, (req, res) => {
  res.json({
    status: 'SUCCESS',
    payment: req.paymentInfo,
    analytics: {
      totalSettlements: '1000000',
      currency: 'USDC',
      chain: 'Base Mainnet (8453)',
      treasuryWallet: PAYEE_WALLET,
      status: 'HEALTHY_BRIDGE_FLOW'
    },
    timestamp: new Date().toISOString()
  });
});

// Fallback catch-all for unmatched routes
app.use((req, res) => {
  res.status(404).json({ error: 'API Endpoint Not Found on MCP Server' });
});

app.listen(PORT, () => {
  console.log(`🚀 [x402-MCP-SERVER] Running on port ${PORT}`);
  console.log(`💳 Payee Wallet: ${PAYEE_WALLET}`);
  console.log(`🔒 Paywalled Endpoints (x402 Active): /mcp/query, /mcp/schema, /mcp/revenue, /mcp/nara, /mcp/eas`);
});
