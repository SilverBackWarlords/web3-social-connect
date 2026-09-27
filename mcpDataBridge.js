import axios from 'axios';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const command = process.argv[2] || 'verify contract parameters';
const paymentProof = process.env.PAYMENT_PROOF || '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef';

async function runBridge() {
  console.log(`📡 [MCP-DATA-BRIDGE] Target: ${SERVER_URL}`);
  console.log(`🔍 Command: "${command}"`);

  try {
    const response = await axios.post(
      `${SERVER_URL}/mcp/query`,
      { prompt: command },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-payment-proof': paymentProof
        }
      }
    );

    console.log('\n✅ [MCP-BRIDGE] Query Execution Success:');
    console.log(JSON.stringify(response.data, null, 2));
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
