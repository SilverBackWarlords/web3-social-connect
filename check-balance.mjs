import { ethers } from "ethers";
import dotenv from "dotenv";
dotenv.config();

async function check() {
  const provider = new ethers.JsonRpcProvider(process.env.BASE_RPC_URL || "https://mainnet.base.org");
  const privateKey = process.env.OPERATIONAL_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY;
  
  if (!privateKey) {
    console.log("❌ Neither OPERATIONAL_PRIVATE_KEY nor EVM_PRIVATE_KEY found in .env");
    return;
  }

  const wallet = new ethers.Wallet(privateKey, provider);
  const balance = await provider.getBalance(wallet.address);
  
  console.log(`👛 Wallet Address: ${wallet.address}`);
  console.log(`💰 ETH Balance: ${ethers.formatEther(balance)} ETH`);
}

check();
