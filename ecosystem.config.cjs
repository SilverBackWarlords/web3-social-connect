module.exports = {
  apps: [
    {
      name: "web3-connect",
      script: "./server.mjs",
      env: {
        PORT: 3000
      },
      out_file: "./logs/web3-connect-out.log",
      error_file: "./logs/web3-connect-error.log",
      merge_logs: true
    },
    {
      name: "mcp-bridge",
      script: "./mcp-server.js",
      env: {
        PORT: 3001
      },
      out_file: "./logs/mcp-bridge-out.log",
      error_file: "./logs/mcp-bridge-error.log",
      merge_logs: true
    }
  ]
};
