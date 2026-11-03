require('dotenv').config();

module.exports = {
  apps: [
    {
      name: "web3-social-connect",
      script: "./server.mjs",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        ADMIN_API_KEY: process.env.ADMIN_API_KEY,
        MCP_API_KEY: process.env.MCP_API_KEY,
        RECEIVING_ADDRESS: process.env.RECEIVING_ADDRESS,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
        BASE_RPC_URL: process.env.BASE_RPC_URL,
      },
    },
  ],
};
