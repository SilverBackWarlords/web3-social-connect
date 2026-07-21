const path = require("path");

exports.onCreateWebpackConfig = ({ stage, actions }) => {
  if (stage === "build-html" || stage === "develop-html") {
    actions.setWebpackConfig({
      resolve: {
        alias: {
          "node-gyp-build": false,
          "bufferutil": false,
          "utf-8-validate": false,
          "ws": false,
        },
        fallback: {
          fs: false,
          path: false,
          os: false,
          crypto: false,
          stream: false,
          http: false,
          https: false,
          zlib: false,
        },
      },
    });
  }
};
