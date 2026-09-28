require('dotenv').config();

module.exports = {
  apps: [
    {
      name: "mcp-bridge",
      script: "./mcp-server.js",
      instances: 1,
      watch: false,
      autorestart: true,
      kill_timeout: 3000,
      exp_backoff_restart_delay: 1000,
      max_memory_restart: "300M",
      time: true,
      out_file: "./logs/mcp-bridge-out.log",
      error_file: "./logs/mcp-bridge-error.log",
      merge_logs: true,
      env: {
        NODE_ENV: "development",
        PORT: 3001,
        PAYEE_WALLET: "0x95685cc5134F04b4C7eF7372E85D52416b89e5dC",
        ENABLE_ONCHAIN_SETTLEMENT: "false",
        RPC_URL: "https://mainnet.base.org"
      }
    },
    {
      name: "web-server",
      script: "./server.js",
      instances: 1,
      watch: false,
      autorestart: true,
      kill_timeout: 3000,
      exp_backoff_restart_delay: 1000,
      max_memory_restart: "500M",
      time: true,
      out_file: "./logs/web-server-out.log",
      error_file: "./logs/web-server-error.log",
      merge_logs: true,
      env: {
        NODE_ENV: "development",
        PORT: 3000,
        BRIDGE_URL: "http://localhost:3001"
      }
    }
  ]
};
