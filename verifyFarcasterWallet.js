import { ethers } from "ethers";

async function verifyWalletBalance() {
  // Pulls target wallet natively from console exports, or defaults to your Farcaster user hash
  const targetWallet = process.env.TARGET_WALLET || "0x4d7e51edd9e9fb4c1e93072293fe446306934a6d";

  // CORRECT STRINGS: Default to the free official Base RPC. No premium keys needed.
  const endpoint = process.env.RPC_ENDPOINT || "https://mainnet.base.org";

  try {
    const provider = new ethers.providers.JsonRpcProvider(endpoint);

    // Validate the hexadecimal string array format before requesting data
    if (!ethers.utils.isAddress(targetWallet)) {
      console.error("❌ Invalid target wallet address mapping:", targetWallet);
      process.exit(1);
    }

    console.log("🔗 Bound RPC Endpoint Node:", endpoint);
    console.log("👤 Scanning Wallet Matrix Target:", targetWallet);

    const balanceWei = await provider.getBalance(targetWallet);
    const balanceEth = ethers.utils.formatEther(balanceWei);

    console.log("\n✅ LEDGER CONNECTION STATUS: ACTIVE");
    console.log(`⛽ Current Base ETH Balance: ${balanceEth} ETH\n`);
  } catch (err) {
    console.error("❌ Ledger verification error:", err?.message ?? err);
    process.exit(2);
  }
}

verifyWalletBalance();
