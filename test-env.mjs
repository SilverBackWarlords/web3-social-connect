import 'dotenv/config';

console.log('--- Environment Variable Verification ---');
console.log('FRONTEND_URL:', process.env.FRONTEND_URL || '❌ MISSING');
console.log('BASE_RPC_URL:', process.env.BASE_RPC_URL || '❌ MISSING');
console.log('RECEIVING_ADDRESS:', process.env.RECEIVING_ADDRESS || '❌ MISSING');
console.log('VITE_CONTRACT_ADDRESS:', process.env.VITE_CONTRACT_ADDRESS || '❌ MISSING');
console.log('VERIFY_TX_ALLOWED_TARGETS:', process.env.VERIFY_TX_ALLOWED_TARGETS || '❌ MISSING');
console.log('TAP_COOLDOWN_MS:', process.env.TAP_COOLDOWN_MS || '❌ MISSING');
console.log('TAP_DAILY_CAP:', process.env.TAP_DAILY_CAP || '❌ MISSING');
console.log('FULFILL_MAX_ETH:', process.env.FULFILL_MAX_ETH || '❌ MISSING');
console.log('MCP_API_KEY:', process.env.MCP_API_KEY ? '✅ PRESENT (Hidden)' : '❌ MISSING');
console.log('----------------------------------------');
