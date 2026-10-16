require('dotenv').config();

module.exports = {
  apps: [
    {
      name: "mcp-bridge",
      script: "./mcp-server.js",
      instances: 1,
      watch: false,
      autorestart: true,
      env_file: ".env",
      env: {
        NODE_ENV: "development",
        PORT: 3001
      }
    },
    {
      name: "web-server",
      script: "./server.js",
      instances: 1,
      watch: false,
      autorestart: true,
      env_file: ".env",
      env: {
        NODE_ENV: "development",
        PORT: 3000,
        STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY
      }
    }
  ]
};
