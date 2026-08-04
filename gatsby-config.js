/**
 * Pristine Storefront ES Module Gatsby Configuration Manifest
 * Aligned for absolute compilation under "type": "module" parameters
 */
const config = {
  siteMetadata: {
    title: "RCS Distribution & Retail",
    description: "Sovereign Web3 E-commerce Gateway",
    siteUrl: "https://web3-social-connect.web.app",
  },
  proxy: {
    prefix: "/api",
    url: "http://127.0.0.1:5001"
  },
  plugins: [
    "gatsby-plugin-react-helmet",
    {
      resolve: "gatsby-source-filesystem",
      options: {
        name: "pages",
        path: "./src/pages/",
      },
    },
  ],
};

export default config;
