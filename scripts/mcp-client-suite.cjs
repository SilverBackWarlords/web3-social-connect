'use strict';

require('dotenv').config();

const http = require('http');
const https = require('https');

const MCP_ENDPOINT = process.env.MCP_ENDPOINT || 'http://localhost:3000/mcp';
const API_KEY = process.env.MCP_API_KEY || '';
const REQUIRE_AUTH = process.env.MCP_REQUIRE_AUTH === '1';
const RUN_RATE_LIMIT = process.env.RUN_RATE_LIMIT === '1';
const TIMEOUT_MS = 10000;
const MAX_BODY_BYTES = 1024 * 1024;

const url = new URL(MCP_ENDPOINT);
const isLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
if (!isLocal && process.env.ALLOW_REMOTE !== '1') {
  console.error('Refusing to run against a non-local endpoint. Set ALLOW_REMOTE=1 to override.');
  process.exit(2);
}
const transport = url.protocol === 'https:' ? https : http;

function rawRequest(rawBody, { auth = true, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const h = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(rawBody),
      ...headers,
    };
    if (auth && API_KEY) h.Authorization = `Bearer ${API_KEY}`;

    const req = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname + url.search,
        method: 'POST',
        headers: h,
        timeout: TIMEOUT_MS,
      },
      (res) => {
        let body = '';
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BODY_BYTES) {
            req.destroy(new Error('Response too large'));
            return;
          }
          body += chunk;
        });
        res.on('end', () => {
          let data = body;
          try { data = JSON.parse(body); } catch (_) {}
          resolve({ status: res.statusCode, headers: res.headers, data, raw: body });
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error(`Timeout after ${TIMEOUT_MS}ms`)));
    req.on('error', reject);
    req.write(rawBody);
    req.end();
  });
}

let nextId = 1;
const rpc = (method, params = {}, opts) =>
  rawRequest(JSON.stringify({ jsonrpc: '2.0', method, params, id: nextId++ }), opts);
const callTool = (name, args = {}, opts) => rpc('tools/call', { name, arguments: args }, opts);

function assert(cond, msg) { if (!cond) throw new Error(msg); }
function errCode(res) { return res.data && res.data.error && res.data.error.code; }
function toolText(res) { return res.data?.result?.content?.[0]?.text; }
const LEAK_PATTERNS = [/at\s+\S+\s+\(.*:\d+:\d+\)/, /node_modules/, /\/home\//, /\.env/i, /PRIVATE_KEY/i, /sk_(live|test)_/];
function assertNoLeak(res, label) {
  for (const p of LEAK_PATTERNS) {
    assert(!p.test(res.raw), `${label}: response may leak internals (matched ${p})`);
  }
}

const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  PASS  ${name} (${Date.now() - t0}ms)`);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
}
function skip(name, why) { console.log(`  SKIP  ${name} (${why})`); }

async function main() {
  console.log(`🧪 [MCP-HARDENED-SUITE] Target: ${MCP_ENDPOINT}\n`);

  console.log('Protocol Assertions');
  await test('initialize returns serverInfo + protocolVersion + capabilities', async () => {
    const res = await rpc('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'mcp-client-suite', version: '1.0.0' },
    });
    assert(res.status === 200, `status ${res.status}`);
    assert(res.data.jsonrpc === '2.0', 'missing jsonrpc 2.0');
    assert(res.data.result?.serverInfo?.name === 'sovereign-rwa-mcp-bridge', 'wrong serverInfo.name');
    assert(res.data.result?.protocolVersion, 'missing protocolVersion');
    assert(res.data.result?.capabilities, 'missing capabilities');
  });

  await test('response id echoes request id', async () => {
    const id = 'abc-123';
    const res = await rawRequest(JSON.stringify({ jsonrpc: '2.0', method: 'tools/list', id }));
    assert(res.data.id === id, `expected id ${id}, got ${res.data.id}`);
  });

  await test('notifications/initialized gets no JSON-RPC result body', async () => {
    const res = await rawRequest(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
    assert([200, 202, 204].includes(res.status), `status ${res.status}`);
    assert(!(res.data && res.data.result), 'notification should not return a result');
  });

  await test('tools/list exposes required tools with JSON Schema', async () => {
    const res = await rpc('tools/list');
    const tools = res.data.result?.tools || [];
    for (const name of ['verify_contract', 'execute_swap', 'query_nara_patent', 'create_checkout']) {
      const t = tools.find((x) => x.name === name);
      assert(t, `missing tool ${name}`);
      assert(t.description, `${name}: missing description`);
      assert(t.inputSchema && t.inputSchema.type === 'object', `${name}: missing/invalid inputSchema`);
    }
  });

  console.log('\nTool Execution Behavior');
  await test('verify_contract happy path returns verified=true or verified text', async () => {
    const res = await callTool('verify_contract', {
      contractAddress: '0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A',
    });
    const text = toolText(res);
    assert(text, `no content: ${JSON.stringify(res.data)}`);
    assert(/\bverified\b/i.test(text) && !/\bunverified\b|\bnot verified\b/i.test(text), `ambiguous output: ${text}`);
  });

  await test('unknown tool is rejected (-32601)', async () => {
    const res = await callTool('non_existent_tool');
    assert([-32601, -32602].includes(errCode(res)), `got ${JSON.stringify(res.data)}`);
  });

  console.log('\nMalformed Payload Handling');
  await test('invalid JSON -> -32700', async () => {
    const res = await rawRequest('{"jsonrpc":"2.0","method":');
    assert(errCode(res) === -32700, `got status ${res.status} ${res.raw.slice(0, 120)}`);
    assertNoLeak(res, 'parse error');
  });

  await test('missing jsonrpc / method -> -32600', async () => {
    const res = await rawRequest(JSON.stringify({ id: 99, foo: 'bar' }));
    assert(errCode(res) === -32600, `got ${res.raw.slice(0, 120)}`);
  });

  await test('prototype-pollution keys are handled safely', async () => {
    const body = '{"jsonrpc":"2.0","id":7,"method":"tools/call","params":{"name":"verify_contract","arguments":{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}}}';
    const res = await rawRequest(body);
    assert(res.status < 500, `server error ${res.status}`);
    assertNoLeak(res, 'proto keys');
  });

  console.log('\nSecurity & Header Posture');
  await test('security headers present, X-Powered-By absent', async () => {
    const res = await rpc('tools/list');
    assert(res.headers['x-content-type-options'] === 'nosniff', 'missing X-Content-Type-Options: nosniff');
    assert(!res.headers['x-powered-by'], 'X-Powered-By is exposed');
  });

  if (REQUIRE_AUTH) {
    await test('unauthenticated request rejected (401/403)', async () => {
      const res = await rpc('tools/list', {}, { auth: false });
      assert([401, 403].includes(res.status), `expected 401/403, got ${res.status}`);
    });
  } else {
    skip('auth rejection tests', 'set MCP_REQUIRE_AUTH=1 once auth middleware is enabled');
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\nAudit Complete. Passed: ${results.length - failed.length}, Failed: ${failed.length}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error('Suite crashed:', e.message);
  process.exit(2);
});
