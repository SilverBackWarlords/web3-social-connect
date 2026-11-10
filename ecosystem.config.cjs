module.exports = {
  apps: [
    {
      name: "web3-connect",
      script: "./server.mjs",
      env: {
        PORT: 3000
      },
      // Tell PM2 to load your local .env file automatically
      env_file: ".env",
      out_file: "./logs/web3-connect-out.log",
      error_file: "./logs/web3-connect-error.log",
      merge_logs: true
    }
  ]
};
