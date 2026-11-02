import express from "express";
import crypto from "node:crypto";

const router = express.Router();

const ETHERSCAN_KEY = process.env.ETHERSCAN_API_KEY || "";
const SERVER_INFO = { name: "sovereign-rwa-mcp-bridge", version: "1.0.0" };
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

// ---- JSON-RPC helpers -------------------------------------------------------
const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
const fail = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const toolResult = (obj, isError = false) => ({
  content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj) }],
  ...(isError ? { isError: true } : {}),
});

// ---- Auth (fail closed, constant-time compare) ------------------------------
// If MCP_API_KEY is not configured, every request is refused (previously it was left open).
// Local development without a key: set ALLOW_LOCAL_BYPASS=1 and NODE_ENV!=production.
const sha256 = (s) => crypto.createHash("sha256").update(s).digest();

function authorized(req) {
  const devBypass =
    process.env.NODE_ENV !== "production" &&
    process.env.ALLOW_LOCAL_BYPASS === "1" &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
  if (devBypass) return true;

  const key = (process.env.MCP_API_KEY || "").trim();
  if (!key) return false;
  const h = req.get("authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  return Boolean(token) && crypto.timingSafeEqual(sha256(token), sha256(key));
}

// ---- Tool registry ----------------------------------------------------------
const tools = {
  verify_contract: {
    description: "Check whether a contract has verified source code on Base mainnet (chain 8453).",
    inputSchema: {
      type: "object",
      properties: { contractAddress: { type: "string", pattern: "^0x[a-fA-F0-9]{40}$" } },
      required: ["contractAddress"],
      additionalProperties: false,
    },
    async run(args) {
      const addr = args?.contractAddress;
      if (typeof addr !== "string" || !ADDRESS_RE.test(addr)) return { invalid: "contractAddress must be a 0x-prefixed 40-hex-character string" };
      if (!ETHERSCAN_KEY) return toolResult("Verification backend not configured (ETHERSCAN_API_KEY missing).", true);
      const u = `https://api.etherscan.io/v2/api?chainid=8453&module=contract&action=getsourcecode&address=${addr}&apikey=${ETHERSCAN_KEY}`;
      const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) return toolResult("Upstream verification service error.", true);
      const j = await r.json();
      const verified = Boolean(j?.result?.[0]?.SourceCode);
      return toolResult({ contractAddress: addr, chainId: 8453, verified });
    },
  },
  execute_swap: {
    description: "Swap tokens via 1inch. Disabled until limits, allowlist, and approval flow are in place.",
    inputSchema: {
      type: "object",
      properties: { fromToken: { type: "string" }, toToken: { type: "string" }, amount: { type: "string" } },
      required: ["fromToken", "toToken", "amount"],
      additionalProperties: false,
    },
    async run() {
      return toolResult("execute_swap is disabled on this server.", true);
    },
  },
  query_nara_patent: {
    description: "Query federal land patent records.",
    inputSchema: {
      type: "object",
      properties: { queryTerm: { type: "string", maxLength: 200 } },
      required: ["queryTerm"],
      additionalProperties: false,
    },
    async run() {
      return toolResult("query_nara_patent is not enabled yet.", true);
    },
  },
  create_checkout: {
    description: "Create a Stripe checkout session.",
    inputSchema: {
      type: "object",
      properties: { tier: { type: "string", maxLength: 64 } },
      required: ["tier"],
      additionalProperties: false,
    },
    async run() {
      return toolResult("create_checkout is not enabled yet.", true);
    },
  },
};

// ---- Router -----------------------------------------------------------------
router.use(express.json({ limit: "100kb" }));

router.post("/", async (req, res) => {
  if (!authorized(req)) return res.status(401).json(fail(null, -32001, "Unauthorized"));

  const body = req.body;
  if (Array.isArray(body)) return res.status(200).json(fail(null, -32600, "Batch requests not supported"));
  const { jsonrpc, method, params, id } = body || {};
  if (jsonrpc !== "2.0" || typeof method !== "string") {
    return res.status(200).json(fail(id, -32600, "Invalid Request"));
  }
  const isNotification = id === undefined;

  try {
    if (method.startsWith("notifications/")) return res.status(204).end();
    if (isNotification) return res.status(204).end();

    switch (method) {
      case "initialize":
        return res.json(ok(id, { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: SERVER_INFO }));

      case "tools/list":
        return res.json(ok(id, {
          tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })),
        }));

      case "tools/call": {
        const name = params?.name;
        if (typeof name !== "string" || !Object.hasOwn(tools, name)) return res.json(fail(id, -32602, "Unknown tool"));
        const out = await tools[name].run(params?.arguments ?? {});
        if (out?.invalid) return res.json(fail(id, -32602, out.invalid));
        return res.json(ok(id, out));
      }

      default:
        return res.json(fail(id, -32601, "Method not found"));
    }
  } catch (err) {
    console.error("[mcp] internal error:", err);
    return res.status(200).json(fail(id, -32603, "Internal error"));
  }
});

router.use((err, _req, res, _next) => {
  if (err?.type === "entity.too.large") return res.status(413).json(fail(null, -32600, "Request too large"));
  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json(fail(null, -32700, "Parse error"));
  }
  console.error("[mcp] middleware error:", err);
  return res.status(500).json(fail(null, -32603, "Internal error"));
});

export default router;
