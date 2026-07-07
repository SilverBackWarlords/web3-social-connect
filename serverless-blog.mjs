import dotenv from "dotenv";
import fetch from "node-fetch";
import { execSync } from "child_process";
dotenv.config();
async function runDecentralizedMarketingAgent() {
  try {
    console.log("🤖 Activating Gemini-Powered Social AI Agent...");
    let accessToken = execSync("gcloud auth print-access-token").toString().trim();
    const geminiKey = process.env.GEMINI_API_KEY;
    const mastodonToken = process.env.MASTODON_ACCESS_TOKEN;
    const mastodonInstance = "https://mstdn.social";
    if (!geminiKey || !mastodonToken) throw new Error("Missing parameters inside .env storage tracks");
    const prompt = "Write a beginner friendly micro-blog post titled Scaling Corporate Capital with Decentralized Data Nodes. Explain that web3 social connect tracks gold, and curation pays a 10 percent royalty distribution.";
    
    const aiUrl = "https://" + "firebasevertexai.googleapis.com" + "/v1beta/projects/web3-social-connect/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent";
    console.log("🧠 Querying live Gemini engine through secure proxy tunnel rails...");
    const aiResponse = await fetch(aiUrl, { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + accessToken, "x-goog-user-project": "web3-social-connect" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }] }) });
    const aiJson = await aiResponse.json();
    if (aiJson.error) throw new Error(aiJson.error.message);
    const generatedText = aiJson.candidates[0].content.parts[0].text;
    const shortText = generatedText.length > 330 ? generatedText.substring(0, 325) + "..." : generatedText;
    const statusPayload = "🔱 RCS AI BRIEFING:\n\n" + shortText + "\n\n🛰️ Operations via RCS DISTRIBUTION & RETAIL, LLC. Portal: web3-social-connect.web.app";
    console.log("📡 Broadcasting unique AI payload to the Fediverse mainnet...");
    const targetUrl = mastodonInstance + "/api/v1/statuses";
    const fediverseResponse = await fetch(targetUrl, { method: "POST", headers: { "Authorization": "Bearer " + mastodonToken, "Content-Type": "application/json" }, body: JSON.stringify({ status: statusPayload, visibility: "public" }) });
    const fediverseJson = await fediverseResponse.json();
    if (fediverseJson.error) throw new Error(fediverseJson.error);
    console.log("✅ Success: Live Post URL:", fediverseJson.url);
    process.exit(0);
  } catch (e) {
    console.log("❌ Fediverse Agent Operational Halt:", e.message);
    process.exit(1);
  }
}
runDecentralizedMarketingAgent();