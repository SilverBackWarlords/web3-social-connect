// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Sovereign Liquidity & Asset Audit Engine
// =============================================================
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { createPublicClient, http, formatEther, formatUnits } from 'viem';
import { base } from 'viem/chains';
import Stripe from 'stripe';

dotenv.config();

const RPC_URL = process.env.INFURA_BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';
const publicClient = createPublicClient({ chain: base, transport: http(RPC_URL) });

// Relayer Wallet Address derived from your private key
let rawKey = process.env.EVM_PRIVATE_KEY || process.env.RELAYER_PRIVATE_KEY || process.env.PRIVATE_KEY || '';
rawKey = rawKey.trim().replace(/^["']|["']$/g, '');
const formattedPrivateKey = rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`;

async function auditLiquidity() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 RCS SOVEREIGN ASSET & LIQUIDITY AUDIT');
  console.log('═══════════════════════════════════════════════════════');

  // 1. Check Base Mainnet On-Chain Balances (ETH & USDC)
  try {
    const { privateKeyToAccount } = await import('viem/accounts');
    const account = privateKeyToAccount(formattedPrivateKey);
    console.log(`\n💎 [Channel 2] Base Mainnet Wallet: ${account.address}`);
    
    const ethBalance = await publicClient.getBalance({ address: account.address });
    console.log(`   - Native ETH Balance: ${formatEther(ethBalance)} ETH`);

    // USDC on Base Mainnet contract address
    const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
    const usdcBalance = await publicClient.readContract({
      address: USDC_ADDRESS,
      abi: [{ name: 'balanceOf', type: 'function', inputs: [{ name: 'account', type: 'address' }], outputs: [{ type: 'uint256' }] }],
      functionName: 'balanceOf',
      args: [account.address]
    });
    console.log(`   - USDC Balance: $${formatUnits(usdcBalance, 6)} USD`);
  } catch (err) {
    console.error('❌ On-Chain Audit Error:', err.message);
  }

  // 2. Check Stripe Balance & Payouts (Fiat Cash)
  const stripeKey = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_KEY;
  if (stripeKey) {
    try {
      console.log(`\n💳 [Channel 1] Checking Stripe Balance & Payouts...`);
      const stripe = new Stripe(stripeKey);
      const balance = await stripe.balance.retrieve();
      
      const availableUSD = balance.available.find(b => b.currency === 'usd')?.amount || 0;
      const pendingUSD = balance.pending.find(b => b.currency === 'usd')?.amount || 0;

      console.log(`   - Available for Payout: $${(availableUSD / 100).toFixed(2)} USD`);
      console.log(`   - Pending Clearing: $${(pendingUSD / 100).toFixed(2)} USD`);
      console.log(`   - Target Bank Routing: Stride (*195) | Account (*8847)`);
    } catch (err) {
      console.error('❌ Stripe API Error:', err.message);
    }
  } else {
    console.log(`\n⚠️ [Channel 1] Stripe Key not explicitly set in environment variables.`);
  }

  // 3. Check CJ Affiliate API Inflows
  const cjKey = process.env.CJ_API_KEY;
  if (cjKey) {
    console.log(`\n🌐 [Channel 3] CJ Affiliate API Key detected. Ready to pull active commission streams.`);
  } else {
    console.log(`\n⚠️ [Channel 3] CJ_API_KEY not configured.`);
  }

  console.log('\n═══════════════════════════════════════════════════════');
}

auditLiquidity();
