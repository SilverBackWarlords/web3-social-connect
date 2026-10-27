import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const jwt = process.env.PINATA_JWT ? process.env.PINATA_JWT.replace(/['"]/g, '') : '';

if (!jwt) {
  console.error("❌ PINATA_JWT not found in .env!");
  process.exit(1);
}

async function cleanPinata() {
  console.log("🔍 Fetching pinned items from Pinata...");
  try {
    const res = await fetch("https://api.pinata.cloud/data/pinList?status=pinned&pageLimit=1000", {
      headers: { Authorization: `Bearer ${jwt}` }
    });
    
    const data = await res.json();
    if (!data.rows || data.rows.length === 0) {
      console.log("No pins found on Pinata.");
      return;
    }

    console.log(`Found ${data.rows.length} total pins. Cleaning up old pins...`);
    const sorted = data.rows.sort((a, b) => new Date(b.date_pinned) - new Date(a.date_pinned));
    const toDelete = sorted.slice(1); // Keep the newest pin

    if (toDelete.length === 0) {
      console.log("Only 1 pin found. Nothing to delete.");
      return;
    }

    for (const pin of toDelete) {
      console.log(`🗑️ Unpinning CID: ${pin.ipfs_pin_hash} (${pin.metadata?.name || "unnamed"})`);
      const delRes = await fetch(`https://api.pinata.cloud/pinning/unpin/${pin.ipfs_pin_hash}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${jwt}` }
      });
      if (delRes.ok) {
        console.log(`   ✅ Successfully unpinned ${pin.ipfs_pin_hash}`);
      } else {
        console.log(`   ⚠️ Failed to unpin ${pin.ipfs_pin_hash}: ${delRes.statusText}`);
      }
    }
    console.log("✅ Pinata cleanup complete!");
  } catch (err) {
    console.error("❌ Error cleaning Pinata:", err.message);
  }
}

cleanPinata();
