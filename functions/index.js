process.env.NODE_ENV = "production";

const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

// Set region
setGlobalOptions({ region: "us-central1" });

let app;
try {
  app = require("../server");
} catch (e) {
  // Fallback if server uses ES modules or needs handling
  console.error("Failed to load server.js directly:", e);
}

exports.api = onRequest(app);
