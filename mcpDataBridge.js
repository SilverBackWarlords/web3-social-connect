import 'dotenv/config'; // Must be line 1!
import axios from 'axios';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const command = process.argv[2] || 'verify contract parameters';
const mcpApiKey = process.env.MCP_API_KEY || '';

async function runBridge() {
  console.log(`📡 [MCP-DATA-BRIDGE] Target: ${SERVER_URL}`);
  console.log(`🔍 Command: "${command}"`);

  if (!mcpApiKey) {
    console.warn('⚠️  [MCP-DATA-BRIDGE] Warning: MCP_API_KEY environment variable is not set.');
  }

  try {
    const response = await axios.post(
      `${SERVER_URL}/mcp/query`,
      { prompt: command },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${mcpApiKey}`
        }
      }
    );

    console.log('\n✅ [MCP-BRIDGE] Execution Success:');
    
    // Print nested data if available, otherwise print full body
    const output = response.data?.data || response.data;
    console.log(JSON.stringify(output, null, 2));

  } catch (error) {
    if (error.response) {
      console.error(`\n❌ [MCP-BRIDGE] Response Error (${error.response.status}):`);
      console.error(JSON.stringify(error.response.data, null, 2));
    } else {
      console.error(`\n❌ [MCP-BRIDGE] Network Error: ${error.message}`);
    }
    process.exit(1);
  }
}

runBridge();
