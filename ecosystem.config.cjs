require('dotenv').config();

module.exports = {
  apps: [
    {
      name: "mcp-bridge",
      script: "./server.js",
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "development",
        PORT: 3001,
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC",
        ENABLE_ONCHAIN_SETTLEMENT: "false",
        RPC_URL: "https://mainnet.base.org",
        SUBGRAPH_URL: "https://api.studio.thegraph.com/query/1755903/sovereign-rwa-index/v1.0.1",
        ETHERSCAN_API_KEY: process.env.ETHERSCAN_API_KEY || ""
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3001,
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC",
        ENABLE_ONCHAIN_SETTLEMENT: "true",
        RPC_URL: "https://mainnet.base.org",
        SUBGRAPH_URL: "https://api.studio.thegraph.com/query/1755903/sovereign-rwa-index/v1.0.1",
        ETHERSCAN_API_KEY: process.env.ETHERSCAN_API_KEY || ""
      }
    },
    {
      name: "web-server",
      script: "./server.js",
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "development",
        PORT: 3000,
        BRIDGE_URL: "http://localhost:3001",
        SUBGRAPH_URL: "https://api.studio.thegraph.com/query/1755903/sovereign-rwa-index/v1.0.1",
        ETHERSCAN_API_KEY: process.env.ETHERSCAN_API_KEY || ""
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
        BRIDGE_URL: "http://localhost:3001",
        SUBGRAPH_URL: "https://api.studio.thegraph.com/query/1755903/sovereign-rwa-index/v1.0.1",
        ETHERSCAN_API_KEY: process.env.ETHERSCAN_API_KEY || ""
      }
    }
  ]
};
