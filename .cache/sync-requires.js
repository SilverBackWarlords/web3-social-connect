
// prefer default export if available
const preferDefault = m => (m && m.default) || m


exports.components = {
  "component---cache-dev-404-page-js": preferDefault(require("/home/rcsonework/web3-social-connect/.cache/dev-404-page.js")),
  "component---src-pages-blog-js": preferDefault(require("/home/rcsonework/web3-social-connect/src/pages/Blog.js")),
  "component---src-pages-gaming-js": preferDefault(require("/home/rcsonework/web3-social-connect/src/pages/Gaming.js")),
  "component---src-pages-index-js": preferDefault(require("/home/rcsonework/web3-social-connect/src/pages/index.js")),
  "component---src-pages-streaming-js": preferDefault(require("/home/rcsonework/web3-social-connect/src/pages/Streaming.js"))
}

