const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore();
async function testConnection() {
  console.log("⏳ Connecting...");
  try {
    const snap = await db.collection("transmissions").limit(1).get();
    console.log("✅ Success! Firestore Connected.");
    console.log("🚀 Ready to launch.");
  } catch (e) {
    console.error("❌ Auth Failed:", e.message);
  }
}
testConnection();
