module.exports = {
  apps: [
    {
      name: "web-server",
      script: "./server.mjs",
      interpreter: "node",
      node_args: "--env-file=.env",
      env: {
        NODE_ENV: "production"
      }
    }
  ]
};
