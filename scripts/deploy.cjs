const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("🚀 Starting Production Deployment on Base Mainnet...");
  console.log("🔑 Master Treasury/Deployer Wallet:", deployer.address);

  const balance = await deployer.provider.getBalance(deployer.address);
  console.log("💰 Wallet Balance:", ethers.formatEther(balance), "ETH");

  // 1. Deploy SovereignGoldRWA
  console.log("\n📦 Deploying SovereignGoldRWA...");
  const SovereignGoldRWA = await ethers.getContractFactory("SovereignGoldRWA");
  const goldRWA = await SovereignGoldRWA.deploy();
  await goldRWA.waitForDeployment();
  const goldAddress = await goldRWA.getAddress();
  console.log("✅ SovereignGoldRWA Live at:", goldAddress);

  // 2. Deploy SovereignHandshake
  console.log("\n🤝 Deploying SovereignHandshake...");
  const SovereignHandshake = await ethers.getContractFactory("SovereignHandshake");
  const handshake = await SovereignHandshake.deploy();
  await handshake.waitForDeployment();
  const handshakeAddress = await handshake.getAddress();
  console.log("✅ SovereignHandshake Live at:", handshakeAddress);

  console.log("\n-------------------------------------------------------");
  console.log("COPY THESE ADDRESSES FOR BASESCAN VERIFICATION:");
  console.log("Gold RWA Contract:      ", goldAddress);
  console.log("Handshake Contract:     ", handshakeAddress);
  console.log("-------------------------------------------------------");
}

main().catch((error) => {
  console.error("❌ Deployment failed:", error);
  process.exitCode = 1;
});
