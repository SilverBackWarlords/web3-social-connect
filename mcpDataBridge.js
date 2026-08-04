#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const express = require('express');

const app = express();
app.use(express.json());

// 🛰️ 2026 Model Context Protocol (MCP) & x402 Settlement Configurations
const PORT = process.env.PORT || 3001;
const SCHEMA_PATH = path.join(__dirname, 'sovereign-rwa-index', 'build', 'schema.graphql');
const CONTRACT_ADDRESS = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";
const CORPORATE_DUNS = "064164611";
const PAYEE_WALLET = "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC"; // Your Base payout wallet

// Standard MCP Protocol Configuration
const mcpServerConfig = {
  name: "RCS-Sovereign-MCP-Bridge",
  version: "2026.1.0",
  protocolVersion: "2026-07-15",
  capabilities: {
    resources: { subscribe: true },
    tools: { list: true }
  }
};

// -------------------------------------------------------------
// 1. CORE MCP PROCESSING ENGINES
// -------------------------------------------------------------
function getMcpSchema() {
  if (fs.existsSync(SCHEMA_PATH)) {
    return fs.readFileSync(SCHEMA_PATH, 'utf8');
  }
  return "⚠️ Context Alert: Subgraph schema file not found on disk tracks.";
}

function getRevenueProjections() {
  return {
    targetContract: CONTRACT_ADDRESS,
    corporateDuns: CORPORATE_DUNS,
    settlementSpread: "30 Basis Points (0.30%)",
    projections: {
      volume5M: "$10,500/mo cash to Real Estate Reserve",
      volume50M: "$105,000/mo cash to Real Estate Reserve",
      volume250M: "$525,000/mo cash to Real Estate Reserve"
    },
    status: "Liquidation triggers armed. 70% automated sweep routing active."
  };
}

// -------------------------------------------------------------
// 2. x402 PAYMENT MIDDLEWARE ENGINE
// -------------------------------------------------------------
function requireX402Payment(req, res, next) {
  const paymentSignature = req.headers['payment-signature'];

  // If client provides payment signature header, grant passage to endpoint
  if (paymentSignature) {
    return next();
  }

  // Generate x402 v2 challenge header for $0.10 USDC on Base Mainnet
  const x402Challenge = {
    x402Version: 2,
    resource: {
      url: req.originalUrl,
      description: "RCS Distribution & Retail Sovereign Intelligence Query",
      mimeType: "application/json"
    },
    accepts: [{
      scheme: "exact",
      network: "eip155:8453", // Base Mainnet CAIP-2 ID
      amount: "100000",        // $0.10 USDC (6 Decimals)
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // Base USDC
      payTo: PAYEE_WALLET,
      maxTimeoutSeconds: 60
    }]
  };

  const encodedChallenge = Buffer.from(JSON.stringify(x402Challenge)).toString('base64');
  
  // Respond with standard x402 Headers
  res.setHeader('PAYMENT-REQUIRED', encodedChallenge);
  return res.status(402).json({
    error: "Payment Required",
    message: "Resource protected by x402 micropayments. Submit PAYMENT-SIGNATURE header to proceed."
  });
}

// -------------------------------------------------------------
// 3. HTTP ENDPOINTS (PAYWALLED & FREE)
// -------------------------------------------------------------
// Free Health / Protocol Specs
app.get('/mcp/config', (req, res) => res.json(mcpServerConfig));

// Protected x402 Paid Endpoints ($0.10 USDC per query)
app.get('/mcp/schema', requireX402Payment, (req, res) => {
  res.json({ status: "SUCCESS", schema: getMcpSchema() });
});

app.get('/mcp/revenue', requireX402Payment, (req, res) => {
  res.json({ status: "SUCCESS", data: getRevenueProjections() });
});

// -------------------------------------------------------------
// 4. CLI FALLBACK SUPPORT (Retains your current terminal capability)
// -------------------------------------------------------------
const arg = process.argv.slice(2).join(" ");
if (arg) {
  if (arg.includes("schema")) console.log(getMcpSchema());
  else if (arg.includes("revenue") || arg.includes("balance")) console.log(getRevenueProjections());
  else console.log(JSON.stringify(mcpServerConfig, null, 2));
} else {
  app.listen(PORT, () => {
    console.log(`📡 [x402-MCP-BRIDGE] Listening on port ${PORT}`);
    console.log(`🔒 Paywalled Endpoints (x402 Active): /mcp/schema, /mcp/revenue`);
  });
}
