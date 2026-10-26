#!/bin/bash
set -e

JWT=$(grep PINATA_JWT .env | cut -d '=' -f2)
ACTIVE_CID="QmbsUx5rjbRL16dHWqm3HauP1u2xfgxHUZMWmgtrTEW4cV"

echo "🔍 Fetching pinned items from Pinata..."
curl -s --request GET \
  --url "https://api.pinata.cloud/data/pinList?status=pinned&pageLimit=1000" \
  --header "Authorization: Bearer $JWT" > pinata_pins.json

echo "🗑️ Analyzing old test pins..."

# Parse CIDs safely using Node.js reading directly from pinata_pins.json
node -e '
  const fs = require("fs");
  const activeCid = "'$ACTIVE_CID'";
  try {
    const rawData = fs.readFileSync("pinata_pins.json", "utf8");
    const data = JSON.parse(rawData);
    if (data.rows) {
      const toDelete = data.rows
        .filter(r => r.ipfs_pin_hash !== activeCid)
        .map(r => r.ipfs_pin_hash);
      console.log(`Found ${data.rows.length} total pins. ${toDelete.length} will be unpinned.`);
      fs.writeFileSync("cids_to_delete.json", JSON.stringify(toDelete, null, 2));
    }
  } catch (err) {
    console.error("Error parsing Pinata response:", err.message);
    process.exit(1);
  }
'

rm -f pinata_pins.json

node -e '
  const fs = require("fs");
  const https = require("https");
  
  if (!fs.existsSync("cids_to_delete.json")) process.exit(0);
  const cids = JSON.parse(fs.readFileSync("cids_to_delete.json", "utf8"));
  const jwt = "'$JWT'";

  if (cids.length === 0) {
    console.log("✅ No legacy pins found to delete!");
    process.exit(0);
  }

  async function unpinNext(index) {
    if (index >= cids.length) {
      console.log("✨ Clean up complete!");
      fs.unlinkSync("cids_to_delete.json");
      return;
    }
    const cid = cids[index];
    const req = https.request(`https://api.pinata.cloud/pinning/unpin/${cid}`, {
      method: "DELETE",
      headers: { "Authorization": `Bearer ${jwt}` }
    }, (res) => {
      console.log(`[${index + 1}/${cids.length}] Unpinned CID: ${cid} (${res.statusCode})`);
      setTimeout(() => unpinNext(index + 1), 300);
    });
    req.on("error", (e) => console.error(`Failed to unpin ${cid}:`, e.message));
    req.end();
  }
  unpinNext(0);
'
