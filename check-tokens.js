// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Base Mainnet Token Balance Inspector
// =============================================================
import dotenv from 'dotenv';
import { createPublicClient, http, formatUnits } from 'viem';
import { base } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';

dotenv.config();

const RPC_URL = process.env.INFURA_BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';
const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });

let rawKey = process.env.EVM_PRIVATE_KEY || process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY || '';
rawKey = rawKey.trim().replace(/^["']|["']$/g, '');
const account = privateKeyToAccount(rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`);

async function checkWalletTokens() {
  console.log(`🔍 Scanning wallet ${account.address} on Base Mainnet...`);

  // Common Base tokens to check (Add your RCS Sovereign token contract address here if deployed)
  const tokens = [
    { name: 'USDC', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 },
    { name: 'USDbC', address: '0xd9aAEc86B65D86f6A7B5B1b0c42ffa531710b6Ca', decimals: 6 }
  ];

  for (const token of tokens) {
    try {
      const bal = await publicClient.readContract({
        address: token.address,
        abi: [{ name: 'balanceOf', type: 'function', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] }],
        functionName: 'balanceOf',
        args: [account.address]
      });
      console.log(`   - ${token.name}: ${formatUnits(bal, token.decimals)}`);
    } catch (err) {
      console.log(`   - ${token.name}: Error fetching balance`);
    }
  }
}

checkWalletTokens();
