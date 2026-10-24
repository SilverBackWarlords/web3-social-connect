module.exports = {
  apps: [
    {
      name: "web-server",
      script: "./server.js",
      instances: 1,
      watch: false,
      autorestart: true,
      max_restarts: 10,
      env: { NODE_ENV: "development", PORT: 3000 },
      env_production: { NODE_ENV: "production", PORT: 3000 }
    }
  ]
};
