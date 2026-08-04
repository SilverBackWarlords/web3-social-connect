require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ path: "./.env" });

const PRIVATE_KEY = process.env.PRIVATE_KEY;
const INFURA_KEY = process.env.INFURA_GAS_API_KEY;
const BASESCAN_API_KEY = process.env.BASESCAN_API_KEY;

module.exports = {
  solidity: "0.8.20",
  sourcify: {
    enabled: false
  },
  networks: {
    baseMainnet: {
      url: `https://base-mainnet.infura.io/v3/${INFURA_KEY}`,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : []
    }
  },
  etherscan: {
    apiKey: BASESCAN_API_KEY,
    customChains: [
      {
        network: "baseMainnet",
        chainId: 8453,
        urls: {
          apiURL: "https://api.etherscan.io/v2/api",
          browserURL: "https://basescan.org"
        }
      }
    ]
  }
};
