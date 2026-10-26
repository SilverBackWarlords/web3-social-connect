#!/bin/bash
set -e

echo "🚀 [1/4] Cleaning previous build caches..."
rm -rf dist/ .cache/ node_modules/.cache

echo "⚙️ [2/4] Building application with strict RAM constraint (1024MB)..."
NODE_OPTIONS="--max-old-space-size=1024" npm run build

if [ ! -d "dist" ]; then
  echo "❌ [ERROR] Build directory (dist) not found."
  exit 1
fi

echo "📦 [3/4] Pinning dist folder to Pinata IPFS..."

# Safely extract ONLY the PINATA_JWT line from .env (ignoring RSA keys)
JWT=$(grep "^PINATA_JWT=" .env | cut -d '=' -f2- | tr -d '"' | tr -d "'")

if [ -z "$JWT" ]; then
  echo "❌ [ERROR] PINATA_JWT is missing from .env file."
  exit 1
fi

# Build curl file arguments for all files inside dist/ preserving paths
CURL_ARGS=()
CURL_ARGS+=(-F "pinataMetadata={\"name\":\"RCS Web3 Sovereign Connect Gateway Production\", \"keyvalues\":{\"enterprise_flow\":\"ACTIVE_MAINNET_NODE\"}}")

while IFS= read -r -d '' file; do
  rel_path="${file#dist/}"
  CURL_ARGS+=(-F "file=@${file};filename=dist/${rel_path}")
done < <(find dist -type f -print0)

RESPONSE=$(curl -s --request POST \
  --url https://api.pinata.cloud/pinning/pinFileToIPFS \
  --header "Authorization: Bearer $JWT" \
  "${CURL_ARGS[@]}")

echo "📡 Response from Pinata:"
echo "$RESPONSE"

echo "✨ [4/4] Deployment complete!"
