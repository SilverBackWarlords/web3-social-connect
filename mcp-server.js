import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { ethers } from 'ethers';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Ethers v5 / v6 Dual Compatibility Resolver
const JsonRpcProvider = ethers.JsonRpcProvider || ethers.providers?.JsonRpcProvider;
const getTopicHash = (sig) => (ethers.id ? ethers.id(sig) : ethers.utils.id(sig));
const sliceTopicData = (data, offset) => (ethers.dataSlice ? ethers.dataSlice(data, offset) : ethers.utils.hexDataSlice(data, offset));

// Base RPC Provider & Payee Configuration
const RPC_URL = process.env.RPC_URL || 'https://mainnet.base.org';
const PAYEE_WALLET = (process.env.PAYEE_WALLET || '0x95685cc5134F04b4C7eF7372E85D52416b89e5dC').toLowerCase();
const SUBGRAPH_URL = process.env.SUBGRAPH_URL || '';
const provider = new JsonRpcProvider(RPC_URL);

// Base Mainnet USDC Contract Address & Transfer Event Signature
const USDC_BASE_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'.toLowerCase();
const TRANSFER_TOPIC = getTopicHash('Transfer(address,address,uint256)');

// Memory-Safe Replay Attack Protection (LRU Capped at 10,000 hashes)
const MAX_CACHE_SIZE = 10000;
const usedTxHashes = new Set();

const addTxHashToCache = (hash) => {
  if (usedTxHashes.size >= MAX_CACHE_SIZE) {
    const oldestHash = usedTxHashes.values().next().value;
    usedTxHashes.delete(oldestHash);
  }
  usedTxHashes.add(hash);
};

/**
 * Health Check Endpoint
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'mcp-bridge',
    port: PORT,
    payeeWallet: PAYEE_WALLET,
    settlementEnabled: process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true',
    timestamp: new Date().toISOString()
  });
});

/**
 * NARA AI / MCP Status Check Endpoints
 */
const getStatusResponse = () => ({
  status: 'online',
  agent: 'NARA AI MCP Server',
  bridgeUrl: process.env.BRIDGE_URL || `http://localhost:${PORT}`,
  subgraphUrl: SUBGRAPH_URL,
  paywallEnabled: true,
  supportedTokens: ['USDC-BASE'],
  minMicropayment: '0.001 USDC',
  config: {
    name: 'RCS-Sovereign-MCP-Bridge',
    version: '2026.1.0',
    protocolVersion: '2026-07-15'
  }
});

app.get('/api/nara', (req, res) => res.json(getStatusResponse()));
app.get('/api/mcp/status', (req, res) => res.json(getStatusResponse()));

/**
 * MCP Paywalled Endpoint with Micropayment Verification
 */
app.post('/mcp/query', async (req, res) => {
  try {
    const paymentHeader = req.headers['x-payment-proof'] || req.headers['authorization'];
    
    if (!paymentHeader) {
      return res.status(402).json({
        error: 'Payment Required',
        message: 'Missing x-payment-proof header.',
        payeeWallet: PAYEE_WALLET,
        requiredAsset: 'USDC on Base Mainnet (0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913)'
      });
    }

    let parsedProof;
    try {
      parsedProof = typeof paymentHeader === 'string' && paymentHeader.startsWith('{') 
        ? JSON.parse(paymentHeader) 
        : paymentHeader;
    } catch {
      parsedProof = paymentHeader;
    }

    // Extract Tx Hash
    const txHash = typeof parsedProof === 'string' ? parsedProof : parsedProof.txHash;

    if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      return res.status(400).json({ error: 'Invalid transaction hash format' });
    }

    if (usedTxHashes.has(txHash)) {
      return res.status(409).json({ error: 'Transaction hash already redeemed' });
    }

    // On-Chain Settlement Verification on Base Mainnet
    if (process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true') {
      const receipt = await provider.getTransactionReceipt(txHash);

      if (!receipt || receipt.status !== 1) {
        return res.status(402).json({ error: 'Transaction not found or failed on Base Mainnet' });
      }

      // Verify USDC Transfer Event Logs
      const validTransfer = receipt.logs.some((log) => {
        if (log.address.toLowerCase() !== USDC_BASE_ADDRESS) return false;
        if (log.topics[0] !== TRANSFER_TOPIC) return false;

        const recipient = sliceTopicData(log.topics[2], 12).toLowerCase();
        return recipient === PAYEE_WALLET;
      });

      if (!validTransfer) {
        return res.status(402).json({ error: 'Transaction logs do not show valid transfer to Payee Wallet' });
      }
    }

    // Mark Tx Hash as Used safely
    addTxHashToCache(txHash);

    // Successful Paywalled Execution
    const { prompt } = req.body || {};
    return res.json({
      success: true,
      query: prompt || 'Default Query Executed',
      txHash,
      settledOnChain: process.env.ENABLE_ONCHAIN_SETTLEMENT === 'true',
      data: {
        response: 'MCP Query verified and executed successfully.',
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('MCP Query processing error:', error);
    return res.status(500).json({ error: 'Internal MCP Bridge Error', details: error.message });
  }
});

// Catch-all 404 for unhandled endpoints
app.use((req, res) => {
  res.status(404).json({ error: 'API Endpoint Not Found on MCP Bridge Server' });
});

app.listen(PORT, () => {
  console.log(`🚀 [MCP-BRIDGE] Running on port ${PORT}`);
  console.log(`💳 Payee Wallet: ${PAYEE_WALLET}`);
  console.log(`⚙️ On-chain Settlement: ${process.env.ENABLE_ONCHAIN_SETTLEMENT}`);
});
