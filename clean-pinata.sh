#!/bin/bash
set -e

# Load .env variables safely
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

# Clean quotes from JWT if present
JWT=$(echo "$PINATA_JWT" | tr -d '"' | tr -d "'")

if [ -z "$JWT" ]; then
  echo "❌ PINATA_JWT not found in .env!"
  exit 1
fi

echo "🔍 Fetching pinned items from Pinata..."
curl -s --request GET \
  --url "https://api.pinata.cloud/data/pinList?status=pinned&pageLimit=1000" \
  --header "Authorization: Bearer $JWT" > pinata_pins.json

echo "🗑️ Analyzing old test pins..."

node -e '
const fs = require("fs");
try {
  const rawData = fs.readFileSync("pinata_pins.json", "utf8");
  const data = JSON.parse(rawData);
  if (!data.rows || data.rows.length === 0) {
    console.log("No pins found.");
    process.exit(0);
  }
  console.log(`Found ${data.rows.length} total pins.`);
  const sorted = data.rows.sort((a, b) => new Date(b.date_pinned) - new Date(a.date_pinned));
  const activePin = sorted[0];
  console.log(`🔒 Keeping latest pin: ${activePin.ipfs_pin_hash} (${activePin.metadata.name || "unnamed"})`);
  
  const toDelete = sorted.slice(1);
  fs.writeFileSync("to_delete.json", JSON.stringify(toDelete.map(p => p.ipfs_pin_hash)));
} catch (e) {
  console.error("Error parsing pins:", e);
  process.exit(1);
}
'

if [ -f to_delete.json ]; then
  node -e '
  const fs = require("fs");
  const jwt = "'$JWT'";
  const cids = JSON.parse(fs.readFileSync("to_delete.json", "utf8"));
  async function unpinAll() {
    for (const cid of cids) {
      console.log(`🗑️ Unpinning CID: ${cid}`);
      try {
        const res = await fetch(`https://api.pinata.cloud/pinning/unpin/${cid}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${jwt}` }
        });
        if (res.ok) {
          console.log(`   Successfully unpinned ${cid}`);
        } else {
          console.log(`   Failed to unpin ${cid}: ${res.statusText}`);
        }
      } catch (err) {
        console.error(`   Error unpinning ${cid}:`, err.message);
      }
    }
    console.log("✅ Cleanup complete!");
  }
  unpinAll();
  '
fi
