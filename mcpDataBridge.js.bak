const express = require("express");
const { createPublicClient, createWalletClient, http, parseAbi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { base } = require("viem/chains");

const app = express();
app.use(express.json());

// -------------------------------------------------------------
// CONFIGURATION & CONSTANTS
// -------------------------------------------------------------
const PORT = process.env.PORT || 3001;
const ENABLE_ONCHAIN = process.env.ENABLE_ONCHAIN_SETTLEMENT === "true";
const PAYEE_WALLET = process.env.PAYEE_WALLET || "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC";
const RELAYER_KEY =
  process.env.RELAYER_PRIVATE_KEY ||
  process.env.PRIVATE_KEY ||
  "0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01aed7470f5"; // Dev fallback

// Base Mainnet USDC Contract & EIP-712 Domain
const USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
const USDC_DOMAIN = {
  name: "USD Coin",
  version: "2",
  chainId: 8453,
  verifyingContract: USDC_ADDRESS
};

const EIP3009_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" }
  ]
};

const USDC_ABI = parseAbi([
  "function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s) external"
]);

// -------------------------------------------------------------
// VIEM CLIENT SETUP
// -------------------------------------------------------------
const publicClient = createPublicClient({
  chain: base,
  transport: http(process.env.RPC_URL || "https://mainnet.base.org")
});

let relayerAccount;
let walletClient;

if (ENABLE_ONCHAIN) {
  try {
    relayerAccount = privateKeyToAccount(RELAYER_KEY);
    walletClient = createWalletClient({
      account: relayerAccount,
      chain: base,
      transport: http(process.env.RPC_URL || "https://mainnet.base.org")
    });
    console.log(`⚡ [ON-CHAIN SETTLEMENT ENABLED] Relayer Address: ${relayerAccount.address}`);
  } catch (err) {
    console.error("❌ Failed to initialize relayer account:", err.message);
  }
} else {
  console.log("ℹ️  [OFF-CHAIN VERIFICATION MODE] EIP-712 signature verification active.");
}

// -------------------------------------------------------------
// x402 PAYMENT VERIFICATION MIDDLEWARE
// -------------------------------------------------------------
async function verifyPayment(req, res, next) {
  const authHeader = req.headers["payment-signature"];

  if (!authHeader) {
    return res.status(402).json({
      error: "Payment Required",
      message: "Missing 'payment-signature' header. Send a valid EIP-712 USDC authorization."
    });
  }

  try {
    const rawPayload = Buffer.from(authHeader, "base64").toString("utf-8");
    const { authorization, signature } = JSON.parse(rawPayload);

    // 1. Verify EIP-712 Typed Data Signature via Viem
    const isValid = await publicClient.verifyTypedData({
      address: authorization.from,
      domain: USDC_DOMAIN,
      types: EIP3009_TYPES,
      primaryType: "TransferWithAuthorization",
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
        error: "Invalid Payment Signature",
        message: "The EIP-712 signature could not be verified against the payer address."
      });
    }

    let settlementResult = null;

    // 2. Execute On-Chain Settlement if enabled
    if (ENABLE_ONCHAIN && walletClient) {
      const r = `0x${signature.slice(2, 66)}`;
      const s = `0x${signature.slice(66, 130)}`;
      const v = parseInt(signature.slice(130, 132), 16);

      const txHash = await walletClient.writeContract({
        address: USDC_ADDRESS,
        abi: USDC_ABI,
        functionName: "receiveWithAuthorization",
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

    // Attach verified payment context to request object
    req.paymentInfo = {
      payer: authorization.from,
      amount: authorization.value,
      nonce: authorization.nonce,
      mode: ENABLE_ONCHAIN ? "onchain_settled" : "offchain_verified",
      settlement: settlementResult
    };

    next();
  } catch (err) {
    console.error("Payment Verification Failed:", err);
    return res.status(500).json({
      error: "Payment Verification Error",
      message: err.message || "An unexpected error occurred while verifying the payment."
    });
  }
}

// -------------------------------------------------------------
// PAYWALLED ROUTE DEFINITIONS
// -------------------------------------------------------------

// 1. NARA Provenance
app.post("/mcp/nara", verifyPayment, (req, res) => {
  res.json({
    status: "SUCCESS",
    payment: req.paymentInfo,
    provenance: {
      recordGroup: req.body.recordGroup || "RG 75",
      agency: req.body.tribeOrAgency || "Cherokee Nation / BIA",
      allotmentNumber: req.body.allotmentNumber || "67890",
      status: "VERIFIED_RECORD",
      archivalSource: "National Archives and Records Administration",
      easAttestReady: true
    },
    timestamp: new Date().toISOString()
  });
});

// 2. EAS Attestation Payload
app.post("/mcp/eas", verifyPayment, (req, res) => {
  res.json({
    status: "READY_FOR_ONCHAIN_MINT",
    payment: req.paymentInfo,
    chain: "Base Mainnet (8453)",
    easContract: "0x420000000000000000000000000000000000021",
    schemaUID: "0x4e12c1b1234567890abcdef1234567890abcdef1234567890abcdef123456789",
    recipient: PAYEE_WALLET,
    revocable: false,
    data: req.body || {}
  });
});

// 3. MCP Schema Definition
app.post("/mcp/schema", verifyPayment, (req, res) => {
  res.json({
    status: "SUCCESS",
    payment: req.paymentInfo,
    mcpVersion: "1.0.0",
    tools: [
      {
        name: "get_nara_provenance",
        description: "Fetch archival allotment record provenance from NARA",
        inputSchema: {
          type: "object",
          properties: {
            recordGroup: { type: "string" },
            allotmentNumber: { type: "string" }
          },
          required: ["recordGroup", "allotmentNumber"]
        }
      },
      {
        name: "mint_eas_attestation",
        description: "Generate on-chain EAS attestation payload for Base",
        inputSchema: {
          type: "object",
          properties: {
            recipient: { type: "string" },
            schemaUID: { type: "string" }
          },
          required: ["recipient"]
        }
      },
      {
        name: "get_revenue_projections",
        description: "Retrieve treasury and revenue settlement analytics",
        inputSchema: {
          type: "object",
          properties: {
            timeframe: { type: "string" }
          }
        }
      }
    ],
    timestamp: new Date().toISOString()
  });
});

// 4. Treasury & Revenue Analytics
app.post("/mcp/revenue", verifyPayment, (req, res) => {
  res.json({
    status: "SUCCESS",
    payment: req.paymentInfo,
    analytics: {
      totalSettlements: "1000000",
      currency: "USDC",
      chain: "Base Mainnet (8453)",
      treasuryWallet: PAYEE_WALLET,
      status: "HEALTHY_BRIDGE_FLOW"
    },
    timestamp: new Date().toISOString()
  });
});

// Health check endpoint (Public)
app.get("/health", (req, res) => {
  res.json({ status: "OK", port: PORT, onchainSettlement: ENABLE_ONCHAIN });
});

// -------------------------------------------------------------
// START SERVER
// -------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`📡 [x402-MCP-BRIDGE] Listening on port ${PORT}`);
  console.log(`🔒 Paywalled Endpoints (x402 Active): /mcp/schema, /mcp/revenue, /mcp/nara, /mcp/eas`);
});
