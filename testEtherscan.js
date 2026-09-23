import 'dotenv/config';

const apiKey = process.env.ETHERSCAN_API_KEY;

if (!apiKey) {
  console.error("❌ Error: ETHERSCAN_API_KEY is missing or empty.");
  process.exit(1);
}

async function testKey() {
  const address = "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC";

  // Test 1: Base Mainnet (Chain ID 8453) via V2 API
  console.log("Testing Base Mainnet (Chain ID 8453) via Etherscan V2 API...");
  const baseV2Url = `https://api.etherscan.io/v2/api?chainid=8453&module=account&action=balance&address=${address}&tag=latest&apikey=${apiKey}`;

  try {
    const res = await fetch(baseV2Url);
    const data = await res.json();
    console.log("Base Mainnet V2 Response:", data);
  } catch (err) {
    console.error("❌ Base V2 Request Failed:", err.message);
  }

  // Test 2: Ethereum Mainnet (Chain ID 1) via V2 API
  console.log("\nTesting Ethereum Mainnet (Chain ID 1) via Etherscan V2 API...");
  const ethV2Url = `https://api.etherscan.io/v2/api?chainid=1&module=account&action=balance&address=${address}&tag=latest&apikey=${apiKey}`;

  try {
    const res = await fetch(ethV2Url);
    const data = await res.json();
    console.log("Ethereum Mainnet V2 Response:", data);
  } catch (err) {
    console.error("❌ Ethereum V2 Request Failed:", err.message);
  }
}

testKey();
