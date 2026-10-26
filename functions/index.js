process.env.NODE_ENV = "production";

const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

// Set region
setGlobalOptions({ region: "us-central1" });

let app;
try {
  const serverModule = require("../server");
  app = serverModule.default || serverModule;
} catch (e) {
  console.error("Failed to load server.js directly:", e);
}

exports.api = onRequest(app);
