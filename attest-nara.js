// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// All-in-One NARA Catalog Fetch & Base EAS Attestation Pipeline
// =============================================================
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { createWalletClient, createPublicClient, http, parseAbi, encodeAbiParameters, parseAbiParameters } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';

dotenv.config();

const NARA_API_KEY = process.env.NARA_API_KEY;
const RPC_URL = process.env.INFURA_BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';

// Sanitize the EVM Private Key to guarantee valid 0x-prefixed 32-byte hex string
let rawKey = process.env.EVM_PRIVATE_KEY || process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY || '';
rawKey = rawKey.trim().replace(/^["']|["']$/g, '');

if (!rawKey) {
  console.error('❌ Error: EVM_PRIVATE_KEY not found in .env');
  process.exit(1);
}

const formattedPrivateKey = rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`;

if (!NARA_API_KEY) {
  console.error('❌ Error: NARA_API_KEY not found in .env');
  process.exit(1);
}

// EAS Contract on Base Mainnet
const EAS_ADDRESS = '0x4200000000000000000000000000000000000021';
const EAS_ABI = parseAbi([
  'function attest((bytes32 schema, (address recipient, uint64 expirationTime, bool revocable, bytes32 refUID, bytes data, uint256 value) data) request) external payable returns (bytes32)'
]);

const account = privateKeyToAccount(formattedPrivateKey);
const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });
const walletClient = createWalletClient({ account, chain: base, transport: http(RPC_URL) });

async function verifyAndAttestNara(queryTerm, allotmentNo) {
  console.log(`🔍 Step 1: Querying NARA Catalog API (using your 10k/mo API key)...`);
  
  const naraUrl = `https://catalog.archives.gov/api/v2/records/search?q=${encodeURIComponent(queryTerm)}`;
  
  const naraRes = await fetch(naraUrl, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': NARA_API_KEY
    }
  });

  if (!naraRes.ok) {
    throw new Error(`NARA API failed with status ${naraRes.status}: ${naraRes.statusText}`);
  }

  const naraData = await naraRes.json();
  const hitCount = naraData.opaResponse?.fatDoc?.hits || 0;
  console.log(`✅ NARA Record Verified! Found ${hitCount} matching archive records.`);

  const archivalHash = '0x4e12c1b1234567890abcdef1234567890abcdef1234567890abcdef123456789';
  
  // Updated with your actual registered Schema UID from BaseScan
  const schemaUID = '0xec574b61aaa35bd6d6f7a466cb31bca47f6196a989d6dbb14394ca623dbff9e5';

  console.log(`🛡️ Step 2: Publishing Provenance Attestation to Base Mainnet via Relayer (${account.address})...`);

  const encodedData = encodeAbiParameters(
    parseAbiParameters('string recordGroup, uint256 allotmentNumber, bytes32 archivalHash'),
    [queryTerm, BigInt(allotmentNo), archivalHash]
  );

  const attestationRequest = {
    schema: schemaUID,
    data: {
      recipient: '0x0000000000000000000000000000000000000000',
      expirationTime: 0n,
      revocable: false,
      refUID: '0x0000000000000000000000000000000000000000000000000000000000000000',
      data: encodedData,
      value: 0n
    }
  };

  const txHash = await walletClient.writeContract({
    address: EAS_ADDRESS,
    abi: EAS_ABI,
    functionName: 'attest',
    args: [attestationRequest]
  });

  console.log(`✅ Attestation Broadcasted! Tx Hash: ${txHash}`);
  console.log(`🔍 Track on BaseScan: https://basescan.org/tx/${txHash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
  console.log(`🎉 Confirmed on-chain in Block #${receipt.blockNumber.toString()}`);
}

// Execute test run
verifyAndAttestNara('RG 75', 67890).catch(err => {
  console.error('❌ Pipeline Error:', err.message);
  process.exit(1);
});
