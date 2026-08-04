import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

export const onCreateWebpackConfig = ({ actions }) => {
  actions.setWebpackConfig({
    resolve: {
      fallback: {
        crypto: require.resolve("crypto-browserify"),
      },
    },
  });
};
