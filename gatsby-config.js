module.exports = {
  proxy: {
    prefix: "/api",
    url: "http://127.0.0.1:5001"
  },
  plugins: [
    {
      resolve: `gatsby-plugin-google-gtag`,
      options: {
        trackingIds: [
          "G-H1CE1JM74N"
        ],
        pluginConfig: {
          head: true,
          respectDNT: true
        }
      }
    },
    {
      resolve: `gatsby-source-rss-feed`,
      options: {
        url: `https://blogspot.com`,
        name: `RcsBloggerSignals`,
      }
    }
  ]
};
