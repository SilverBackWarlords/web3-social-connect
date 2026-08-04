/**
 * Clean Production ES Module Gatsby Node API Overrides
 * Purged of all external data background crawlers for maximum SSR stability
 */
export const onCreateWebpackConfig = ({ stage, loaders, actions }) => {
  if (stage === "build-html" || stage === "develop-html" || stage === "build-javascript") {
    actions.setWebpackConfig({
      module: {
        rules: [
          {
            test: /@walletconnect|@reown|@thirdweb-dev|ethers|viem|bufferutil|utf-8-validate/,
            use: loaders.null(),
          },
        ],
      },
      resolve: {
        fallback: {
          crypto: false,
          stream: false,
          assert: false,
          http: false,
          https: false,
          os: false,
          url: false,
          zlib: false
        }
      }
    });
  }
};
