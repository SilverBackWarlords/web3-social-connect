#!/bin/bash
cd "$(dirname "$0")"
source .env
CAMPAIGNS=("🔱 RCS UPDATE: Seamlessly swap real-world assets utilizing our deep 1inch aggregated liquidity routing matrices on Base Mainnet. Technology is sovereignty. web3-social-connect.web.app" "⛓️ SYSTEMS LOG: Your decentralized identity belongs to you. Experience peer-to-peer connectivity natively via web3-social-connect.web.app #Base" "📊 COMPLIANCE METRICS: Real-World Asset (RWA) attestations are indexing on our dedicated subgraphs right now. Audit ledger volume live: web3-social-connect.web.app")
STATE_FILE="social_rotation_state.txt"
if [ ! -f "$STATE_FILE" ]; then echo "0" > "$STATE_FILE"; fi
INDEX=$(cat "$STATE_FILE")
CURRENT_MSG=${CAMPAIGNS[$INDEX]}
echo "📡 ENGINE INITIALIZED: Dispatching Campaign Node ID: $INDEX"
./sendTelemetryBriefing.sh "$CURRENT_MSG"
./sendFarcasterCast.sh "$CURRENT_MSG"
NEXT_INDEX=$(( (INDEX + 1) % ${#CAMPAIGNS[@]} ))
echo "$NEXT_INDEX" > "$STATE_FILE"
echo "🔒 STATE REGISTERED: Next initialization targeted to Campaign Node ID: $NEXT_INDEX"
