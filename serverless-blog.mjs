import dotenv from "dotenv";
import fetch from "node-fetch";
import { publishBriefingToBlog } from "./bloggerPublisher.js";

dotenv.config();

async function generateBriefingText(geminiKey, model) {
  const prompt =
    "Write a beginner friendly micro-blog post titled Scaling Corporate Capital with Decentralized Data Nodes. Explain that web3 social connect tracks gold, and curation pays a 10 percent royalty distribution.";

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

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    throw new Error(`Gemini HTTP ${aiResponse.status}: ${errorText}`);
  }

  const aiJson = await aiResponse.json();
  if (aiJson.error) {
    throw new Error(`Gemini API error: ${aiJson.error.message}`);
  }

  const generatedText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
  if (!generatedText) {
    throw new Error("Empty response returned from Gemini");
  }

  return generatedText;
}

async function runDecentralizedMarketingAgent() {
  const bloggerRequired = process.env.BLOGGER_REQUIRED !== "false";

  try {
    console.log("🤖 Activating Gemini-Powered Social AI Agent...");
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error("Missing GEMINI_API_KEY in environment or .env");
    }

    const model = process.env.GEMINI_MODEL || "gemini-3-flash-preview";
    const generatedText = await generateBriefingText(geminiKey, model);

    const formattedBody = generatedText
      .replace(/\n{2,}/g, "</p><p>")
      .replace(/\n/g, "<br>");

    const payload = {
      title: `🔱 Scaling Corporate Capital with Decentralized Data Nodes — ${new Date().toLocaleDateString()}`,
      bodyText: `<p>${formattedBody}</p><p><strong>Operations via RCS DISTRIBUTION &amp; RETAIL, LLC.</strong></p>`
    };

    try {
      await publishBriefingToBlog(payload);
    } catch (blogError) {
      console.error("❌ Blogger publishing failed:", blogError.message);
      if (blogError.response?.data || blogError.errors) {
        console.error("Google API details:", JSON.stringify(blogError.response?.data || blogError.errors));
      }

      if (bloggerRequired) {
        throw blogError;
      }

      console.warn("⚠️ Continuing because BLOGGER_REQUIRED is set to 'false'.");
    }

    process.exit(0);
  } catch (e) {
    console.error("❌ Briefing Agent Operational Halt:", e.message);
    if (e.stack) {
      console.error(e.stack);
    }
    process.exit(1);
  }
}

runDecentralizedMarketingAgent();
