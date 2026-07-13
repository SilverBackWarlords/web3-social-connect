const hre = require("hardhat");

async function main() {
  console.log("🚀 BROADCASTING LIVE RCS REAL-WORLD ASSET SMART CONTRACT TO BASE MAINNET...");
  
  const SovereignGoldRWA = await hre.ethers.getContractFactory("SovereignGoldRWA");
  const goldContract = await SovereignGoldRWA.deploy();
  await goldContract.waitForDeployment();
  
  const liveAddress = await goldContract.getAddress();
  console.log("==========================================================================");
  console.log(`👑 MAINNET DEPLOYMENT SUCCESS: Contract Mint Engine Live at: ${liveAddress}`);
  console.log("==========================================================================");
  console.log("📊 Copy this contract address prefix token and update your src/pages/index.js values!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
