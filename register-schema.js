// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Register Custom NARA Provenance Schema on Base Mainnet EAS
// =============================================================
import dotenv from 'dotenv';
import { createWalletClient, createPublicClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';

dotenv.config();

const RPC_URL = process.env.INFURA_BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';

let rawKey = process.env.EVM_PRIVATE_KEY || process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY || '';
rawKey = rawKey.trim().replace(/^["']|["']$/g, '');

if (!rawKey) {
  console.error('❌ Error: EVM_PRIVATE_KEY not found in .env');
  process.exit(1);
}

const formattedPrivateKey = rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`;

// EAS Schema Registry Contract on Base Mainnet
const SCHEMA_REGISTRY_ADDRESS = '0x4200000000000000000000000000000000000020';
const SCHEMA_REGISTRY_ABI = parseAbi([
  'function register(string memory schema, address resolver, bool revocable) external returns (bytes32)'
]);

const account = privateKeyToAccount(formattedPrivateKey);
const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });
const walletClient = createWalletClient({ account, chain: base, transport: http(RPC_URL) });

async function registerNaraSchema() {
  // Schema definition for NARA records
  const schemaDefinition = 'string recordGroup, uint256 allotmentNumber, bytes32 archivalHash';
  const resolverAddress = '0x0000000000000000000000000000000000000000'; // No custom resolver
  const isRevocable = false;

  console.log(`🛡️ Registering NARA Schema on Base Mainnet via Account: ${account.address}`);
  console.log(`📄 Schema String: "${schemaDefinition}"`);

  try {
    const txHash = await walletClient.writeContract({
      address: SCHEMA_REGISTRY_ADDRESS,
      abi: SCHEMA_REGISTRY_ABI,
      functionName: 'register',
      args: [schemaDefinition, resolverAddress, isRevocable]
    });

    console.log(`✅ Registration Transaction Broadcasted! Tx Hash: ${txHash}`);
    console.log(`🔍 Track on BaseScan: https://basescan.org/tx/${txHash}`);

    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    console.log(`🎉 Schema Registered Successfully in Block #${receipt.blockNumber.toString()}`);
    console.log(`💡 Check BaseScan logs for your newly generated Schema UID hash!`);
  } catch (err) {
    console.error('❌ Schema Registration Failed:', err.message);
  }
}

registerNaraSchema();
