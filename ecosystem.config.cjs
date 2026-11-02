module.exports = {
  apps: [
    {
      name: "web3-social-connect",
      script: "./server.mjs",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
