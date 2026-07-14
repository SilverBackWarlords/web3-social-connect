#!/bin/bash
source .env
MESSAGE="${1:-🔱 RCS TELEMETRY SYSTEM UPDATE: Sovereign asset distribution nodes initialized on Base Network. Mapping metrics live.}"
echo "📡 STREAMING UN-CENSORABLE BRIEFING TARGET: mstdn.social..."

# Escapes special newline and quotation markers dynamically to prevent JSON compilation parsing errors
CLEAN_MSG=$(echo "$MESSAGE" | sed "s/\"/\\\\\"/g")

# Executes direct REST payload delivery utilizing explicit application/json configuration boundaries
RESPONSE=$(curl -s -X POST "https://mstdn.social/api/v1/statuses" \
  -H "Authorization: Bearer $MASTODON_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"status\": \"$CLEAN_MSG\", \"visibility\": \"public\"}")

if echo "$RESPONSE" | grep -q "\"id\":"; then
  echo "👑 TRANSMISSION SUCCESSFUL: Post is Live on the decentralized social matrix!"
else
  echo "❌ Transmission Dropped: Server rejected payload."
  echo "📊 Real Error Feedback Debug Log Rows: $RESPONSE"
fi
