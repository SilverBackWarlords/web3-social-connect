import dotenv from "dotenv";
import fs from "fs";
import path from "path";

if (!globalThis.__sovereignEnvLoaded) {
  dotenv.config({ override: true });
  globalThis.__sovereignEnvLoaded = true;
}

const FEATURE_PILLARS = [
  {
    key: "shopping_assistant",
    label: "Shopping Assistant & Fast Storefront",
    ctaText: "Try the Shopping Assistant →",
    ctaUrl: "https://silverbackwarlords.github.io/?utm_source=blogger&utm_medium=referral&utm_campaign=assistant_launch",
    angle:
      "Highlight the interactive Shopping Assistant in Gemini DApp Companion—how it helps shoppers browse gear, check item details and regional shipping (US $5.00, Canada $8.50, International $12.99), and check out cleanly via Google Pay, PayPal Business, or Base L2 on a fast storefront."
  },
  {
    key: "cipher_quest_gold",
    label: "Midday Cipher Quest & Gold Points",
    ctaText: "Play Midday Cipher Quest →",
    ctaUrl: "https://silverbackwarlords.github.io/?utm_source=blogger&utm_medium=referral&utm_campaign=cipher_quest",
    angle:
      "Encourage daily engagement with the Midday Cipher Quest (+50.00 Gold), interactive challenges, and per-user session isolation via Farcaster FID or Base wallet address."
  },
  {
    key: "base_l2_miniapp",
    label: "Base L2 Mini App & On-Chain Rails",
    ctaText: "Launch Base L2 Hub →",
    ctaUrl: "https://silverbackwarlords.github.io/?utm_source=blogger&utm_medium=referral&utm_campaign=base_l2_hub",
    angle:
      "Frame 'Social Meets Sovereign Utility on Base': explain how Farcaster Mini App FID 3342325 on Base connects social discovery with on-chain utility (RCS SOVEREIGN CONNECT and USDC) alongside express fiat checkout, keeping FID 3342325 strictly as the Mini App's identifier while each user uses their own connected profile or wallet."
  },
  {
    key: "storefront_sprint",
    label: "Storefront AI Assistant & Product SEO Sprint",
    ctaText: "View Sprint Details →",
    ctaUrl: "https://geminidappcompanion.blogspot.com/2026/11/web3-storefront-ai-assistant-product.html",
    angle:
      "Share how founders on Base, Farcaster, or web storefronts can book a 3–5 day Storefront AI + SEO Sprint ($450 starter) for a product-aware AI assistant, JSON-LD Product schema, and clean product card UX by emailing rcsoneshop@gmail.com with subject 'SPRINT INQUIRY — [Store/Mini App Name]' or messaging @geminidapp."
  }
];

function parseCliArgs(argv) {
  const args = argv.slice(2);
  let dryRun = false;
  let featureArg = process.env.BLOG_FEATURE || "";
  let customTopic = process.env.BLOG_TOPIC || "";
  const freeText = [];

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === "--dry-run") {
      dryRun = true;
    } else if (token === "--feature" && args[i + 1]) {
      featureArg = args[++i];
    } else if (token.startsWith("--feature=")) {
      featureArg = token.split("=").slice(1).join("=");
    } else if (token === "--topic" && args[i + 1]) {
      customTopic = args[++i];
    } else if (token.startsWith("--topic=")) {
      customTopic = token.split("=").slice(1).join("=");
    } else {
      freeText.push(token);
    }
  }

  if (!customTopic && freeText.length > 0) {
    customTopic = freeText.join(" ");
  }

  return { dryRun, featureArg, customTopic };
}

function selectPillar(featureArg) {
  if (featureArg) {
    const normalized = featureArg.trim().toLowerCase();
    const match = FEATURE_PILLARS.find(
      (p) =>
        p.key.toLowerCase() === normalized ||
        p.key.toLowerCase().includes(normalized) ||
        p.label.toLowerCase().includes(normalized)
    );
    if (match) return match;
  }

  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - startOfYear) / 86_400_000);
  return FEATURE_PILLARS[dayOfYear % FEATURE_PILLARS.length];
}

function sanitizeHtmlFragment(raw) {
  let text = raw.trim();
  text = text.replace(/^```(?:html)?\s*/i, "").replace(/\s*```$/i, "").trim();

  const hasHtmlTags = /<\/?(p|h[2-4]|ul|ol|li|strong|em|a|div|section)\b/i.test(text);
  if (!hasHtmlTags) {
    const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
    text = blocks
      .map((block) => {
        const escaped = block
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.+?)\*/g, "<em>$1</em>")
          .replace(/\n/g, "<br>");
        return `<p>${escaped}</p>`;
      })
      .join("\n");
  } else {
    text = text.replace(/\sstyle="[^"]*(?:color|background)[^"]*"/gi, "");
  }

  return text;
}

async function callGeminiWithFallback(geminiKey, primaryModel, pillarKey, prompt) {
  const candidateModels = [...new Set([primaryModel, "gemini-3.5-flash-lite"])];
  const retryableStatuses = new Set([429, 500, 502, 503, 504]);
  const maxAttemptsPerModel = 3;
  let lastError = null;

  for (const activeModel of candidateModels) {
    const aiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent`;

    for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
      console.log(
        `🧠 Querying Gemini agent (${activeModel}) for [${pillarKey}] (attempt ${attempt}/${maxAttemptsPerModel})...`
      );

      const aiResponse = await fetch(aiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096
          }
        })
      });

      if (aiResponse.ok) {
        const parsed = await aiResponse.json();
        if (parsed.error) {
          lastError = new Error(`Gemini API error (${activeModel}): ${parsed.error.message}`);
          break;
        }
        return parsed;
      }

      const errorText = await aiResponse.text();
      lastError = new Error(`Gemini HTTP ${aiResponse.status} (${activeModel}): ${errorText}`);

      if (!retryableStatuses.has(aiResponse.status)) {
        throw lastError;
      }

      if (attempt < maxAttemptsPerModel) {
        const backoffMs = 2000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 750);
        console.warn(`⏳ Transient ${aiResponse.status} on ${activeModel}; retrying in ${backoffMs}ms...`);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }

    console.warn(`⚠️ Switching fallback model after ${activeModel} failed...`);
  }

  throw lastError || new Error("All Gemini models failed to respond");
}

async function generateAgentBriefing(geminiKey, model, pillar, customTopic) {
  const focusInstruction = customTopic
    ? `Custom Focus / Announcement: ${customTopic}\nAlso weave in how it connects to the broader web3-social-connect hub (Shopping Assistant, Storefront, Midday Cipher Quest & Gold points, Base L2 Mini App, and the Storefront AI + SEO Sprint).`
    : `Featured Pillar: ${pillar.label}\nAngle: ${pillar.angle}`;

  const prompt = [
    "You are the growth and community agent for web3-social-connect (Gemini DApp Companion, operated by RCS DISTRIBUTION & RETAIL, LLC).",
    "Write a clear, accurate, beginner-friendly daily micro-blog post (around 180-260 words) grounded strictly in real features: the Shopping Assistant, store checkout (Google Pay, PayPal Business, Base L2), Midday Cipher Quest (+50.00 Gold), Base L2 Mini App (FID 3342325), and the 3-5 day Storefront AI + SEO Sprint ($450 starter, rcsoneshop@gmail.com with subject 'SPRINT INQUIRY — [Store/Mini App Name]', @geminidapp).",
    "Never invent unbuilt features such as real-world asset (RWA) tokenization, decentralized data nodes, or curation royalty payouts.",
    focusInstruction,
    "Rules:",
    "- Return ONLY clean HTML body markup using <p>, <h3>, <ul>, <li>, and <strong> tags (no <html>/<body> wrappers, no ``` fences, and NO inline color or background styles).",
    "- Include a short 'Today's Action Step' bullet or closing line inviting readers to try the feature or inquire about a sprint.",
    "- Keep tone practical, clear, and honest—no hype fluff."
  ].join("\n");

  const aiJson = await callGeminiWithFallback(geminiKey, model, pillar.key, prompt);

  const rawText = aiJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
  if (!rawText) {
    throw new Error("Empty response returned from Gemini");
  }

  const cleanHtml = sanitizeHtmlFragment(rawText);
  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });

  const title = customTopic
    ? `⚡ ${customTopic.slice(0, 72)} — ${dateStr}`
    : `⚡ ${pillar.label} — ${dateStr}`;

  return {
    title,
    bodyText: `${cleanHtml}\n<p><strong>Operated by RCS DISTRIBUTION &amp; RETAIL, LLC.</strong></p>`,
    featureKey: pillar.key,
    highlightTitle: `⚡ ${pillar.label}`,
    highlightText: pillar.angle,
    ctaLabel: pillar.ctaText,
    ctaUrl: pillar.ctaUrl
  };
}

async function runDecentralizedMarketingAgent() {
  const bloggerRequired = process.env.BLOGGER_REQUIRED !== "false";
  const { dryRun, featureArg, customTopic } = parseCliArgs(process.argv);

  try {
    console.log("🤖 Activating Sovereign Hub Agentic Briefing Engine...");
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error("Missing GEMINI_API_KEY in environment or .env");
    }

    const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
    const pillar = selectPillar(featureArg);
    const payload = await generateAgentBriefing(geminiKey, model, pillar, customTopic);

    if (dryRun) {
      console.log("\n--- DRY RUN PREVIEW (Not Published) ---");
      console.log("Title:", payload.title);
      console.log("Feature:", payload.featureKey);
      console.log("CTA:", payload.ctaLabel, "->", payload.ctaUrl);
      console.log("Body:\n", payload.bodyText);
      process.exit(0);
    }

      const blogDir = path.resolve("blog");
      fs.mkdirSync(blogDir, { recursive: true });
      const dateStr = new Date().toISOString().slice(0, 10);
      const safeSlug = (payload.featureKey || "dispatch").toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      const filename = `${dateStr}-${safeSlug}.html`;
      const safeTitle = String(payload.title || "Sovereign Dispatch").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const pageHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b0f19; color: #f3f4f6; max-width: 760px; margin: 0 auto; padding: 2rem 1.25rem; line-height: 1.6; }
    a { color: #fbbf24; }
    .meta { color: #9ca3af; font-size: 0.85rem; }
  </style>
</head>
<body>
  <p><a href="./index.html">← All Dispatches</a> | <a href="https://silverbackwarlords.github.io/">Sovereign Hub</a></p>
  <h1>${safeTitle}</h1>
  <p class="meta">Published ${dateStr}</p>
  <article>${payload.bodyText}</article>
</body>
</html>`;
      fs.writeFileSync(path.join(blogDir, filename), pageHtml, "utf8");
      fs.writeFileSync(path.join(blogDir, "latest-dispatch.html"), pageHtml, "utf8");

      const indexPath = path.join(blogDir, "index.html");
      if (fs.existsSync(indexPath)) {
        let indexHtml = fs.readFileSync(indexPath, "utf8");
        const entry = `    <div class="card">\n      <h2><a href="./${filename}">${safeTitle}</a></h2>\n      <p class="meta">${dateStr}</p>\n    </div>\n`;
        if (!indexHtml.includes(filename)) {
          indexHtml = indexHtml.replace("<main>\n", `<main>\n${entry}`);
          fs.writeFileSync(indexPath, indexHtml, "utf8");
        }
      }
      console.log("✅ Wrote static briefing to blog/" + filename);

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
