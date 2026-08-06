const { privateKeyToAccount } = require("viem/accounts");
const crypto = require("crypto");

// -------------------------------------------------------------
// CONFIGURATION & DYNAMIC ROUTE SELECTION
// -------------------------------------------------------------
// Read target route from CLI argument (e.g., /mcp/eas) or default to /mcp/nara
const targetRoute = process.argv[2] || "/mcp/nara";
const formattedRoute = targetRoute.startsWith("/") ? targetRoute : `/${targetRoute}`;
const SERVER_URL = process.env.BRIDGE_URL || `http://localhost:3001${formattedRoute}`;
const PAYEE_WALLET = "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC";

// Base Mainnet USDC EIP-712 Domain
const USDC_DOMAIN = {
  name: "USD Coin",
  version: "2",
  chainId: 8453, // Base Mainnet
  verifyingContract: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" // Base USDC
};

// EIP-3009 TransferWithAuthorization Schema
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

async function generatePaymentHeaderAndQuery() {
  // Use PRIVATE_KEY from environment, or fallback to a local test key
  const privateKey =
    process.env.PRIVATE_KEY ||
    "0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01aed7470f5"; // Dev test key

  const account = privateKeyToAccount(privateKey);
  const now = Math.floor(Date.now() / 1000);

  console.log(`🔑 Payer Address: ${account.address}`);
  console.log(`🎯 Payee Address: ${PAYEE_WALLET}`);

  // 1. Construct EIP-3009 Authorization Message
  const authorization = {
    from: account.address,
    to: PAYEE_WALLET,
    value: 100000n, // $0.10 USDC (6 decimals)
    validAfter: BigInt(now - 30), // Valid starting 30s ago
    validBefore: BigInt(now + 3600), // Valid for 1 hour
    nonce: `0x${crypto.randomBytes(32).toString("hex")}` // Fresh 32-byte nonce
  };

  // 2. Sign EIP-712 Typed Data with Viem
  console.log("✍️  Signing EIP-712 Typed Data via Viem...");
  const signature = await account.signTypedData({
    domain: USDC_DOMAIN,
    types: EIP3009_TYPES,
    primaryType: "TransferWithAuthorization",
    message: authorization
  });

  // 3. Format payload for mcpDataBridge Header
  const payload = {
    authorization: {
      from: authorization.from,
      to: authorization.to,
      value: authorization.value.toString(),
      validAfter: authorization.validAfter.toString(),
      validBefore: authorization.validBefore.toString(),
      nonce: authorization.nonce
    },
    signature
  };

  const base64Header = Buffer.from(JSON.stringify(payload)).toString("base64");

  console.log("\n📦 Generated x402 Header Payload:");
  console.log(`Signature: ${signature}`);
  console.log(`Nonce: ${authorization.nonce}`);

  // 4. Submit Request to mcpDataBridge
  console.log(`\n🚀 Sending HTTP POST to ${SERVER_URL}...`);
  const response = await fetch(SERVER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "payment-signature": base64Header
    },
    body: JSON.stringify({
      recordGroup: "RG 75",
      allotmentNumber: "67890",
      tribeOrAgency: "Cherokee Nation / BIA"
    })
  });

  const responseData = await response.json();

  console.log(`\n📡 Server Response (HTTP ${response.status}):`);
  console.log(JSON.stringify(responseData, null, 2));
}

generatePaymentHeaderAndQuery().catch(console.error);
