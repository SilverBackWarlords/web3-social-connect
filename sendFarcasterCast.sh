#!/bin/bash
# Load and export environment variables from .env
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

MESSAGE="${1:-🔱 RCS TELEMETRY SYSTEM UPDATE: Base Mainnet liquidity pathways fully optimized.}"

if [ -z "$FARCASTER_SIGNER_UUID" ] || [ -z "$NEYNAR_API_KEY" ]; then
  echo "⚠️ Context Alert: Farcaster environment parameters missing inside your .env container."
  exit 1
fi

echo "📡 STREAMING UN-CENSORABLE BRIEFING TARGET: Neynar Farcaster Hub..."

# Escape double quotes for JSON payload
CLEAN_MSG=$(echo "$MESSAGE" | sed 's/"/\\"/g')

RESPONSE=$(curl -s -X POST "https://api.neynar.com/v2/farcaster/cast" \
  -H "api_key: $NEYNAR_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"signer_uuid\": \"$FARCASTER_SIGNER_UUID\", \"text\": \"$CLEAN_MSG\"}")

if echo "$RESPONSE" | grep -q "\"hash\":"; then
  echo "👑 FARCASTER TRANSMISSION SUCCESSFUL: Cast is live across the Web3 social layer!"
  echo "Response: $RESPONSE"
else
  echo "❌ Transmission Dropped: Neynar hub rejected payload configuration."
  echo "Debug Details: $RESPONSE"
fi
