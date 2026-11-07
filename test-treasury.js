// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Treasury Waterfall Integration Test
// =============================================================

function calculateTreasurySplit(amount) {
  const total = typeof amount === 'bigint' ? amount : BigInt(amount || 0);
  
  // 70% Operational Spend & Commercial Inventory
  const operationalShare = (total * 70n) / 100n;
  
  // 15% Business & Living Quarters Allocation
  const livingQuartersShare = (total * 15n) / 100n;
  
  // 15% Sovereign Real Estate & RWA Asset Reserve (absorbs any fractional remainder)
  const rwaReserveShare = total - operationalShare - livingQuartersShare;

  return {
    totalIncoming: total.toString(),
    allocations: {
      operationalSpend_70: operationalShare.toString(),
      livingQuarters_15: livingQuartersShare.toString(),
      rwaReserve_15: rwaReserveShare.toString()
    }
  };
}

console.log("🧪 Running RCS Treasury Waterfall Precision Tests...\n");

// Test cases using USDC base units (6 decimals) and odd amounts to test remainder safety
const testAmounts = [
  1000000n,    // 1.0 USDC
  100000000n,  // 100.0 USDC
  33333333n,   // 33.333333 USDC (Tests odd remainder handling)
  5000000000n  // 5,000.0 USDC
];

let allPassed = true;

testAmounts.forEach((amt, index) => {
  const result = calculateTreasurySplit(amt);
  const op = BigInt(result.allocations.operationalSpend_70);
  const lq = BigInt(result.allocations.livingQuarters_15);
  const rwa = BigInt(result.allocations.rwaReserve_15);
  
  const sum = op + lq + rwa;
  const isZeroLeak = sum === amt;

  console.log(`Test Case ${index + 1}: ${amt.toString()} base units`);
  console.log(`  ├── 70% OpEx:     ${op.toString()}`);
  console.log(`  ├── 15% Quarters: ${lq.toString()}`);
  console.log(`  └── 15% RWA:      ${rwa.toString()}`);
  console.log(`  Verification:     ${isZeroLeak ? '✅ PASS (Zero Leakage)' : '❌ FAIL'}\n`);

  if (!isZeroLeak) allPassed = false;
});

if (allPassed) {
  console.log("🎉 All treasury waterfall split checks passed successfully!");
} else {
  console.error("⚠️ Discrepancy detected in token allocation sum.");
  process.exit(1);
}
