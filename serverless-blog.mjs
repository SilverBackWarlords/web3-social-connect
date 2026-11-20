import dotenv from "dotenv";
import fetch from "node-fetch";
import { publishCryptoMatrixToBlog } from "./bloggerPublisher.js";

dotenv.config();

async function runDecentralizedMarketingAgent() {
  try {
    console.log("🤖 Activating Gemini-Powered Social AI Agent...");
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error("Missing GEMINI_API_KEY inside .env");
    }

    const prompt =
      "Write a beginner friendly micro-blog post titled Scaling Corporate Capital with Decentralized Data Nodes. Explain that web3 social connect tracks gold, and curation pays a 10 percent royalty distribution.";

    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const aiUrl =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`;

    console.log(`🧠 Querying live Gemini engine (${model})...`);
    const aiResponse = await fetch(aiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      })
    });

    const aiJson = await aiResponse.json();
    if (aiJson.error) {
      throw new Error(aiJson.error.message);
    }

    const generatedText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!generatedText) {
      throw new Error("Empty response returned from Gemini");
    }

    const formattedBody = generatedText
      .replace(/\n{2,}/g, "</p><p>")
      .replace(/\n/g, "<br>");

    await publishCryptoMatrixToBlog({
      title: `🔱 Scaling Corporate Capital with Decentralized Data Nodes — ${new Date().toLocaleDateString()}`,
      bodyText: `<p>${formattedBody}</p><p><strong>Operations via RCS DISTRIBUTION &amp; RETAIL, LLC.</strong></p>`
    });

    process.exit(0);
  } catch (e) {
    console.log("❌ Briefing Agent Operational Halt:", e.message);
    process.exit(1);
  }
}

runDecentralizedMarketingAgent();
