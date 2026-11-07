module.exports = {
  apps: [
    {
      name: "web3-connect",
      script: "./server.mjs",
      env: {
        PORT: 3000
      }
    },
    {
      name: "mcp-bridge",
      script: "./mcp-server.js",
      env: {
        PORT: 3001
      }
    }
  ]
};
