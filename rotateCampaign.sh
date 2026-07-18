#!/bin/bash
cd "$(dirname "$0")" && source .env
CAMPAIGNS=("🔱 MASSIVE PRODUCTION SUCCESS: The RCS Sovereign Asset Bridge is LIVE! Execute instant cross-border gold settlements natively on Base and Celo networks: web3-social-connect.web.app" "⛓️ MULTI-CHAIN UNLOCKED: Experience institutional liquidity with our integrated 1inch Robinhood (Chain 4663) and Celo pipelines: web3-social-connect.web.app" "📊 ENTERPRISE AUTOMATION: Real-world asset (RWA) compliance metadata indices are streaming live to our subgraphs: web3-social-connect.web.app")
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
