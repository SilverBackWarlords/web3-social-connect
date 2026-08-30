process.env.NODE_ENV = "production";

const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const app = require("../server");

// Set region to a supported Cloud Functions 2nd Gen region (us-central1)
setGlobalOptions({ region: "us-central1" });

exports.api = onRequest(app);
