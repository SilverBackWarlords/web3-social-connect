require('dotenv').config();

// Enable PM2 Plus APM telemetry with transaction tracing and HTTP tracking
const io = require('@pm2/io');
io.init({
  transactions: true,
  http: true
});

const { ethers } = require('ethers');
const admin = require('firebase-admin');
const { createDropshipOrder } = require('./cjOrder');
const products = require('../config/products.json');

// Contract and network configurations
const CONTRACT_ADDRESS = process.env.GOLD_CONTRACT_ADDRESS || process.env.VITE_GOLD_CONTRACT_ADDRESS || "0x370495330547A1DdA7AbaB280fc0d858Cda65E54";
const BASE_RPC_URL = process.env.BASE_RPC_URL || "https://mainnet.base.org";
const DEFAULT_VID = process.env.CJ_DEFAULT_VID || products[0]?.vid || "97F0B837-F974-4ACF-AB92-79F22F229873";

const CONTRACT_ABI = [
  "event GoldVoucherMinted(address indexed investorNode, uint256 totalGramsMinted, uint256 totalValueSettledWei)"
];

// Initialize Firebase Admin for querying saved user shipping information
if (!admin.apps.length) {
  try {
    admin.initializeApp({
      credential: admin.credential.applicationDefault()
    });
  } catch (err) {
    admin.initializeApp();
  }
}
const db = admin.firestore();

/**
 * Fetch saved shipping information for a given user wallet address from Firestore
 * @param {string} userAddress 
 * @returns {Promise<Object>} Shipping customer payload for CJ Dropshipping
 */
async function getUserShippingInfo(userAddress) {
  const addrLower = userAddress.toLowerCase();
  try {
    let docRef = db.collection("users").doc(addrLower);
    let docSnap = await docRef.get();

    if (!docSnap.exists) {
      docRef = db.collection("users").doc(userAddress);
      docSnap = await docRef.get();
    }

    if (docSnap.exists) {
      const data = docSnap.data();
      const shipping = data.shippingInfo || data.shippingAddress || data.shipping || data;
      if (shipping.fullName || shipping.address || shipping.shippingCustomerName) {
        console.log(`📦 Found saved shipping info in Firestore for address: ${userAddress}`);
        return {
          fullName: shipping.fullName || shipping.shippingCustomerName || shipping.name || "Sovereign Customer",
          address: shipping.address || shipping.shippingAddress || "123 Main St",
          city: shipping.city || shipping.shippingCity || "Detroit",
          state: shipping.state || shipping.shippingState || "MI",
          zip: shipping.zip || shipping.shippingZip || "48201",
          countryCode: shipping.countryCode || shipping.shippingCountryCode || "US",
          country: shipping.country || shipping.shippingCountry || "United States",
          phone: shipping.phone || shipping.shippingPhone || "3135550199",
          fromCountryCode: shipping.fromCountryCode || "CN",
          logisticName: shipping.logisticName || "CJ Packet Ordinary"
        };
      }
    }
  } catch (error) {
    console.warn(`⚠️ Firestore lookup warning for ${userAddress}:`, error.message);
  }

  console.log(`ℹ️ No explicit shipping record found for ${userAddress}. Utilizing fallback shipping profile.`);
  return {
    fullName: `Sovereign Holder (${userAddress.slice(0, 6)}...${userAddress.slice(-4)})`,
    address: "100 Sovereign Way",
    city: "Detroit",
    state: "MI",
    zip: "48201",
    countryCode: "US",
    country: "United States",
    phone: "3135550199",
    fromCountryCode: "CN",
    logisticName: "CJ Packet Ordinary"
  };
}

/**
 * Start listening for GoldVoucherMinted events on Base Mainnet using Block Polling
 */
function startMintListener() {
  console.log("████████████████████████████████████████████████████████████");
  console.log("📡 INITIALIZING BASE MAINNET GOLD VOUCHER MINT EVENT LISTENER...");
  console.log(`⛓️ Contract Target: ${CONTRACT_ADDRESS}`);
  console.log(`🌐 RPC Gateway: ${BASE_RPC_URL}`);
  console.log("████████████████████████████████████████████████████████████\n");

  const provider = new ethers.JsonRpcProvider(BASE_RPC_URL);
  const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);

  let lastCheckedBlock = 0;

  async function pollMintEvents() {
    try {
      const currentBlock = await provider.getBlockNumber();
      if (lastCheckedBlock === 0) {
        lastCheckedBlock = currentBlock - 1;
      }

      if (currentBlock > lastCheckedBlock) {
        const events = await contract.queryFilter(
          contract.filters.GoldVoucherMinted(),
          lastCheckedBlock + 1,
          currentBlock
        );

        for (const event of events) {
          const investorNode = event.args[0];
          const totalGramsMinted = event.args[1];
          const totalValueSettledWei = event.args[2];

          const gramsNum = Number(totalGramsMinted);
          const valueEth = ethers.formatEther(totalValueSettledWei);
          const txHash = event.transactionHash || "N/A";

          console.log("\n------------------------------------------------------------");
          console.log(`🎉 GOLD VOUCHER MINT EVENT DETECTED!`);
          console.log(`👤 Investor Node: ${investorNode}`);
          console.log(`⚖️ Grams Minted: ${gramsNum}`);
          console.log(`💰 Value Settled: ${valueEth} ETH`);
          console.log(`🔗 Transaction Hash: ${txHash}`);
          console.log("------------------------------------------------------------");

          // Pull user's saved shipping info
          console.log(`🔍 Querying shipping records for ${investorNode}...`);
          const customerShipping = await getUserShippingInfo(investorNode);

          // Trigger automatic dropship order fulfillment
          console.log(`🚀 Executing automated CJ Dropship Order fulfillment for VID: ${DEFAULT_VID}...`);
          const orderData = await createDropshipOrder(customerShipping, DEFAULT_VID);
          console.log("✅ Dropship order created successfully:", orderData);
        }

        lastCheckedBlock = currentBlock;
      }
    } catch (err) {
      console.error("⚠️ Polling error:", err.message);
    }
  }

  // Poll every 6 seconds (Base block time is ~2 seconds)
  setInterval(pollMintEvents, 6000);
  pollMintEvents();

  // PM2 UI Heartbeat Log (Outputs to PM2 Dashboard every 30 seconds)
  setInterval(() => {
    console.log(`[${new Date().toISOString()}] 💓 PM2 Heartbeat: Listener active on Base Mainnet | Target: ${CONTRACT_ADDRESS}`);
  }, 30000);

  console.log("🎧 Event listener active (Block Polling Mode). Listening for GoldVoucherMinted events...\n");
  return { provider, contract };
}

// Run listener if executed directly
if (require.main === module) {
  startMintListener();
}

module.exports = { startMintListener, getUserShippingInfo };
