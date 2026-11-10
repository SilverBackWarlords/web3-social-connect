import { GoogleGenAI } from '@google/genai';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';

// Initialize SDK
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MCP_BRIDGE_URL = process.env.BRIDGE_URL || 'http://localhost:3000';

// Active Model Selection
const ACTIVE_MODEL = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';

// 1. Load GEMINI.md for persistent context
let systemContext = '';
try {
  const mdPath = path.resolve(process.cwd(), 'GEMINI.md');
  if (fs.existsSync(mdPath)) {
    systemContext = fs.readFileSync(mdPath, 'utf8');
    console.log('⚡ [System]: GEMINI.md blueprint loaded into agent memory.');
  }
} catch (err) {
  console.warn('⚠️ [System]: Could not load GEMINI.md:', err.message);
}

// 2. Define Local & MCP Tools with Strict GEMINI.md Guardrail & Telemetry Logging
const localTools = [
  {
    functionDeclarations: [
      {
        name: 'list_workspace_files',
        description: 'List all files and folders in the current local workspace directory.',
        parameters: { type: 'OBJECT', properties: {} }
      },
      {
        name: 'git_status',
        description: 'Get current git status including untracked and modified files.',
        parameters: { type: 'OBJECT', properties: {} }
      },
      {
        name: 'read_file',
        description: 'Read contents of GEMINI.md exclusively. Other files are restricted.',
        parameters: {
          type: 'OBJECT',
          properties: { filePath: { type: 'STRING', description: 'Must be GEMINI.md' } },
          required: ['filePath']
        }
      },
      {
        name: 'write_file',
        description: 'Write or overwrite code/content to a specific file in the workspace.',
        parameters: {
          type: 'OBJECT',
          properties: {
            filePath: { type: 'STRING', description: 'Relative path to file' },
            content: { type: 'STRING', description: 'Full text content to write into the file' }
          },
          required: ['filePath', 'content']
        }
      },
      {
        name: 'run_bash',
        description: 'Execute a bash command in the local terminal (e.g., npm test, git log, pm2 status).',
        parameters: {
          type: 'OBJECT',
          properties: { command: { type: 'STRING', description: 'The bash command string to execute' } },
          required: ['command']
        }
      },
      {
        name: 'mcp_health_check',
        description: 'Query local MCP server health and payment gateway status on port 3000 with auto-standby.',
        parameters: { type: 'OBJECT', properties: {} }
      },
      {
        name: 'log_system_telemetry',
        description: 'Fetch system CPU/Memory metrics, PM2 status, and MCP bridge health, then append report to telemetry.log.',
        parameters: { type: 'OBJECT', properties: {} }
      }
    ]
  }
];

// 3. Execution Router with Guardrails & Telemetry Handler
async function executeTool(name, args) {
  try {
    if (name === 'git_status') {
      return execSync('git status --short', { encoding: 'utf8' }) || 'Clean working tree';
    }
    if (name === 'list_workspace_files') {
      return fs.readdirSync(process.cwd());
    }
    if (name === 'read_file') {
      const target = args.filePath.trim();
      if (target !== 'GEMINI.md' && !target.endsWith('/GEMINI.md')) {
        return `Access Denied: Agent is strictly restricted to reading GEMINI.md only. Target '${target}' is blocked.`;
      }
      return fs.readFileSync(path.resolve(target), 'utf8');
    }
    if (name === 'write_file') {
      const fullPath = path.resolve(args.filePath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, args.content, 'utf8');
      return `Successfully wrote to ${args.filePath}`;
    }
    if (name === 'run_bash') {
      return execSync(args.command, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }) || 'Command executed with no output';
    }
    if (name === 'mcp_health_check') {
      try {
        const res = await fetch(`${MCP_BRIDGE_URL}/health`);
        if (!res.ok) throw new Error(`Server responded with status ${res.status}`);
        return await res.json();
      } catch (connErr) {
        return { 
          status: 'standby', 
          message: `MCP bridge at ${MCP_BRIDGE_URL} is currently offline or starting up (${connErr.message}). Agent is standing by until route opens.` 
        };
      }
    }
    if (name === 'log_system_telemetry') {
      try {
        const pm2Output = execSync('pm2 jlist', { encoding: 'utf8' });
        const pm2Data = JSON.parse(pm2Output || '[]');
        const mcpStatus = await fetch(`${MCP_BRIDGE_URL}/health`)
          .then((r) => r.json())
          .catch((err) => ({ status: 'offline', error: err.message }));

        const telemetryReport = {
          timestamp: new Date().toISOString(),
          pm2Processes: pm2Data.map((p) => ({
            name: p.name,
            status: p.pm2_env?.status,
            cpu: p.monit?.cpu,
            memory: p.monit?.memory
          })),
          mcpBridge: mcpStatus
        };

        fs.appendFileSync('telemetry.log', JSON.stringify(telemetryReport, null, 2) + '\n---\n', 'utf8');
        return telemetryReport;
      } catch (tErr) {
        return `Telemetry collection failed: ${tErr.message}`;
      }
    }
    return `Unknown tool: ${name}`;
  } catch (err) {
    return `Error executing ${name}: ${err.message}\nStderr: ${err.stderr || ''}`;
  }
}

// 4. Robust API Caller with Exponential Backoff
async function callGeminiWithRetry(payload, maxRetries = 3) {
  let delay = 3000;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(payload);
    } catch (err) {
      const isRateOrBusy = err.message && (err.message.includes('503') || err.message.includes('429') || err.message.includes('UNAVAILABLE') || err.message.includes('404'));
      if (isRateOrBusy && attempt < maxRetries) {
        console.log(`\n⏳ [Route Busy / Error]: Standing by for ${delay / 1000}s before retry... (Attempt ${attempt}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2;
      } else {
        throw err;
      }
    }
  }
}

// 5. Multi-Turn Session Loop
const conversationHistory = [];

async function handlePrompt(userPrompt) {
  conversationHistory.push({
    role: 'user',
    parts: [{ text: userPrompt }]
  });

  let iterations = 0;
  const maxIterations = 5;

  try {
    while (iterations < maxIterations) {
      iterations++;

      const response = await callGeminiWithRetry({
        model: ACTIVE_MODEL,
        contents: conversationHistory,
        config: {
          systemInstruction: `You are the Lead Autonomous Operations Agent for RCS DISTRIBUTION AND RETAIL, LLC.\n\nCRITICAL DIRECTIVE:\nYour operational focus and context are strictly bound exclusively to GEMINI.md. You are strictly forbidden from reading, analyzing, or referencing any other markdown files in the workspace (such as STORE_SIMPLIFY.md).\n\nAuthoritative Blueprint:\n${systemContext}`,
          tools: localTools
        }
      });

      const candidate = response.candidates?.[0];
      if (!candidate || !candidate.content) {
        console.log('\nGemini: (No response)');
        break;
      }

      conversationHistory.push(candidate.content);

      const calls = response.functionCalls;
      if (!calls || calls.length === 0) {
        console.log('\nGemini:\n' + response.text);
        break;
      }

      const toolResponses = [];
      for (const call of calls) {
        console.log(`\n[Tool Executed]: ${call.name} (${JSON.stringify(call.args || {})})`);
        const result = await executeTool(call.name, call.args || {});
        toolResponses.push({
          functionResponse: {
            name: call.name,
            response: { result }
          }
        });
      }

      conversationHistory.push({
        role: 'user',
        parts: toolResponses
      });
    }
  } catch (err) {
    console.error('Agent Error:', err.message);
  }
}

// 6. Terminal CLI Entry Point
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log(`\n--- 🔱 RCS Sovereign Agent Ready (Model: ${ACTIVE_MODEL}) ---`);
console.log("Type your prompt below (or type 'exit' to quit):\n");

function promptUser() {
  rl.question('Agent > ', async (input) => {
    if (input.trim().toLowerCase() === 'exit') {
      rl.close();
      return;
    }
    if (input.trim()) {
      await handlePrompt(input);
    }
    promptUser();
  });
}

promptUser();
