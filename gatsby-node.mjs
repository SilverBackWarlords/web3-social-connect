import webpack from 'webpack';

export const onCreatePage = ({ page, actions }) => {
  const { createPage } = actions;
  if (page.path.match(/^\/.*/)) {
    page.matchPath = page.path;
    createPage(page);
  }
};

export const onCreateWebpackConfig = ({ actions, stage }) => {
  const isSSR = stage === 'build-html' || stage === 'develop-html';

  actions.setWebpackConfig({
    devtool: false,
    output: {
      ...(isSSR && {
        chunkFormat: 'commonjs',
        libraryTarget: 'commonjs2',
      }),
    },
    optimization: {
      minimize: false,
      minimizer: [],
    },
    module: {
      noParse: /(@coinbase|@ethereumjs|@firebase|@safe-global|@thirdweb-dev|thirdweb|@walletconnect|@magic-sdk|ethers|keccak|js-sha3|node-fetch|whatwg-url|gatsby-core-utils|static-entry)/,
      rules: [
        {
          test: /\.js$/,
          include: /src\/pages/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: ['babel-preset-gatsby'],
              plugins: ['@babel/plugin-transform-modules-commonjs']
            }
          }
        }
      ]
    },
    resolve: {
      mainFields: ['browser', 'module', 'main'],
      conditionNames: ['browser', 'import', 'require'],
      fallback: {
        http: 'stream-http',
        https: 'https-browserify',
        crypto: 'crypto-browserify',
        stream: 'stream-browserify',
        assert: 'assert/',
        util: 'util/',
        buffer: 'buffer/',
        zlib: 'browserify-zlib',
        process: 'process/browser.js',
        os: 'os-browserify/browser',
        url: 'url/',
        path: 'path-browserify',
        fs: false,
        net: false,
        tls: false,
        child_process: false,
      },
    },
    plugins: [
      new webpack.ProvidePlugin({
        process: 'process/browser.js',
        Buffer: ['buffer', 'Buffer'],
      }),
      new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
        resource.request = resource.request.replace(/^node:/, '');
      }),
    ],
  });
};
