import fs from 'fs';

const file = 'server.mjs';
let code = fs.readFileSync(file, 'utf8');

const hardenedRoute = `  // 4.5. Locked On-Chain Fulfillment / Mint Route (Hardened)
  if (pathname === '/api/fulfill-mint' && req.method === 'POST') {
    try {
      // 1. Internal API Key Authentication Guard
      const apiKey = req.headers['x-api-key'] || req.headers['authorization'];
      const expectedKey = process.env.INTERNAL_API_KEY;
      if (expectedKey && apiKey !== expectedKey && apiKey !== \`Bearer \${expectedKey}\`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Unauthorized: Invalid or missing API key' }));
      }

      const { recipientAddress, amountInEther } = data || {};
      if (!recipientAddress) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'recipientAddress required' }));
      }

      const txHash = await withWalletLock(async ({ assertOwner }) => {
        // Assert lease is still valid right before irreversible action
        await assertOwner();

        // Strict dry-run gating: never in production, requires explicit flag
        const isDryRunAllowed = process.env.NODE_ENV !== 'production' && process.env.ENABLE_DRY_RUN === 'true';
        if (data.dryRun && isDryRunAllowed) {
          await new Promise(r => setTimeout(r, 150));
          return "0xDRYRUN_HASH_" + Math.random().toString(16).substring(2, 10);
        }

        // Execute live on-chain transaction atomically under distributed lease lock
        const tx = await operationalWallet.sendTransaction({
          to: recipientAddress,
          value: ethers.parseEther(String(amountInEther || "0.01"))
        });

        await tx.wait();
        return tx.hash;
      });

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, txHash }));
    } catch (err) {
      if (err.name === 'LockTimeoutError') {
        res.writeHead(503, { 
          'Content-Type': 'application/json',
          'Retry-After': '5' 
        });
        return res.end(JSON.stringify({ error: 'Service temporarily unavailable due to high concurrency lock contention', retryAfterSeconds: 5 }));
      }
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }`;

// Find all occurrences of the duplicated 4.5 route block and remove them
// We match from // 4.5. Locked On-Chain Fulfillment up to the closing brace of that route handler
const regex = /\/\/\s*4\.5\.\s*Locked On-Chain Fulfillment[\s\S]*?\}\s*\}/g;

const matches = code.match(regex);
console.log("Found duplicate 4.5 blocks:", matches ? matches.length : 0);

if (matches && matches.length > 0) {
  // Replace the first occurrence with our hardened route, and remove subsequent occurrences
  let replaced = false;
  code = code.replace(regex, (match) => {
    if (!replaced) {
      replaced = true;
      return hardenedRoute;
    }
    return ''; // Remove duplicates
  });

  fs.writeFileSync(file, code, 'utf8');
  console.log("Successfully hardened and deduplicated /api/fulfill-mint in server.mjs!");
} else {
  console.error("Could not find section 4.5 blocks to replace.");
}
