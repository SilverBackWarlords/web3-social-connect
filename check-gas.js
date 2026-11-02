import { ethers } from 'ethers';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const BASE_RPC_URL = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
const provider = new ethers.JsonRpcProvider(BASE_RPC_URL);

const privateKey = process.env.OPERATIONAL_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY;
if (!privateKey) {
  console.error("❌ Error: No operational private key found in .env");
  process.exit(1);
}

const wallet = new ethers.Wallet(privateKey, provider);
const MIN_THRESHOLD = parseFloat(process.env.MIN_ETH_THRESHOLD || "0.002"); // ~2 finney default warning threshold

async function checkGas() {
  try {
    console.log(`🔍 Checking Base Mainnet balance for hot wallet: ${wallet.address}`);
    const balanceWei = await provider.getBalance(wallet.address);
    const balanceEth = parseFloat(ethers.formatEther(balanceWei));

    console.log(`💰 Current Operational Balance: ${balanceEth.toFixed(6)} ETH`);

    if (balanceEth < MIN_THRESHOLD) {
      console.warn(`⚠️ WARNING: Balance is below the safe threshold of ${MIN_THRESHOLD} ETH! Please top up your wallet.`);
    } else {
      console.log(`✅ Balance is healthy and ready for transactions.`);
    }
  } catch (err) {
    console.error(`❌ Failed to fetch wallet balance: ${err.message}`);
  }
}

checkGas();
