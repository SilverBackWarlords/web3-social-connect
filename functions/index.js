const { onRequest } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const app = require("../server");

// Explicitly define regional alignment for Cloud Run
setGlobalOptions({ region: "africa-south1" });

exports.api = onRequest(app);
