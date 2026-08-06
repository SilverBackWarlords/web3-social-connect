module.exports = {
  apps: [
    {
      name: "mcp-bridge",
      script: "./mcpDataBridge.js",
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "development",
        PORT: 3001,
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC",
        ENABLE_ONCHAIN_SETTLEMENT: "false",
        RPC_URL: "https://mainnet.base.org"
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3001,
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC",
        ENABLE_ONCHAIN_SETTLEMENT: "true",
        RPC_URL: "https://mainnet.base.org"
      }
    },
    {
      name: "web-server",
      script: "./server.js", // Change to index.js or app.js if your entry point differs
      watch: false,
      max_memory_restart: "500M",
      env: {
        NODE_ENV: "development",
        PORT: 3000,
        BRIDGE_URL: "http://localhost:3001"
      },
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
        BRIDGE_URL: "http://localhost:3001"
      }
    },
    {
      name: "base-gold-listener",
      script: "./baseGoldListener.js", // Ensure this matches your listener script filename
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "development",
        RPC_URL: "https://mainnet.base.org",
        CHAIN_ID: 8453,
        USDC_CONTRACT: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC"
      },
      env_production: {
        NODE_ENV: "production",
        RPC_URL: "https://mainnet.base.org",
        CHAIN_ID: 8453,
        USDC_CONTRACT: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC"
      }
    }
  ]
};
