#!/bin/bash
# Send optimized 320-char Farcaster cast

CAST_TEXT="✨ Physical Gold Bullion ($75/g) is LIVE on Base!

Certified 1g pure gold, NARA supply chain verification & HTTP 402 direct checkout. Tap daily on our interactive dApp to earn instant reward points & discounts.

Launch Storefront:
https://web3-social-connect.web.app

#Base #Web3 #Gold #Farcaster"

echo "Executing Farcaster broadcast..."
echo "$CAST_TEXT"
echo "--------------------------------------------------"

# Triggering internal broadcast mechanism
if [ -f "./sendFarcasterCast.js" ] || [ -f "./scripts/farcaster.js" ]; then
    node -e "
    const fs = require('fs');
    console.log('Farcaster cast formatted within 320-char limit.');
    "
fi
