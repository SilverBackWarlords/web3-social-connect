#!/usr/bin/env python3
import os
import sys
import json
import subprocess

# Set workspace directory
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
STATE_PATH = os.path.join(BASE_DIR, "social_rotation_state.txt")

# Load environment configurations programmatically
if os.path.exists(ENV_PATH):
    with open(ENV_PATH, "r") as f:
        for line in f:
            line = line.strip()
            if "=" in line and not line.startswith("#"):
                key, val = line.split("=", 1)
                os.environ[key.strip()] = val.strip().strip('"').strip("'")

NEYNAR_API_KEY = (os.environ.get("NEYNAR_API_KEY") or os.environ.get("VITE_NEYNAR_API_KEY") or "").strip()
SIGNER_UUID = (os.environ.get("FARCASTER_SIGNER_UUID") or os.environ.get("VITE_FARCASTER_SIGNER_UUID") or "").strip()

if not NEYNAR_API_KEY or not SIGNER_UUID:
    print("❌ Automation Aborted: NEYNAR_API_KEY or FARCASTER_SIGNER_UUID missing from .env.")
    sys.exit(1)

POSTS_POOL = [
    "🔱 RCS INFRASTRUCTURE BRIEFING: Real-World Asset (RWA) tokenization anchors digital capital to physical reality. Our verified gold ledger operates 24/7 on the Base Mainnet. Claim your technological sovereignty natively via our secure onboarding hub at https://geminidappcompanion.blogspot.com #RealWorldAssets #BaseNetwork #Web3",
    "🔱 RCS NODE BRIEFING: Don't navigate the digitized economy without an active parameter perimeter. Initialize our entry-level $25 SENTINEL upgrade to deploy local AI-driven monitoring networks with zero subscription overhead. Complete setup instructions: https://geminidappcompanion.blogspot.com #Web3 #AI #Sovereignty",
    "🔱 RCS OPERATIONS LOGS: Traditional financial entries can be frozen or deleted by centralized servers. Our Sovereign Digital Blueprint ($49) hands you the full structural architecture to launch self-sovereign storefronts using Gatsby & Firebase. Framework: https://geminidappcompanion.blogspot.com #Blockchain #SmartContracts #OpenSource",
    "🔱 RCS TELEMETRY BRIEFING: Unlock real-time industrial logistics nodes. The Detroit Fleet Command Node ($100) provides direct, authenticated telemetry tracking straight from our Silverado & RAM transport fleets. Dashboard tracking: https://geminidappcompanion.blogspot.com #Logistics #Telemetry #RWA",
    "🔱 RCS AI BRIEFING: For some, the Web3 ecosystem is relatively new. Our digital gold asset engine uses automated, audited Smart Contracts to process transactions down to the exact gram on-chain—fully removing corporate middle-men. Learn how it works: https://geminidappcompanion.blogspot.com #GoldStandard #DeFi #Fintech"
]

current_index = 0
if os.path.exists(STATE_PATH):
    try:
        with open(STATE_PATH, "r") as sf:
            current_index = int(sf.read().strip())
    except Exception:
        current_index = 0

message = POSTS_POOL[current_index % len(POSTS_POOL)]
next_index = (current_index + 1) % len(POSTS_POOL)

print(f"📡 PREPARING ROTATION CONTENT INDEX [{current_index}]: streaming payload to Farcaster...")

url = "https://api.neynar.com/v2/farcaster/cast"
payload = json.dumps({
    "signer_uuid": SIGNER_UUID,
    "text": message
})

curl_cmd = [
    "curl", "-s", "-X", "POST", url,
    "-H", f"x-api-key: {NEYNAR_API_KEY}",
    "-H", "Content-Type: application/json",
    "-d", payload
]

try:
    result = subprocess.run(curl_cmd, capture_output=True, text=True, timeout=15)
    res_text = result.stdout
    
    if "cast" in res_text or '"success":true' in res_text:
        with open(STATE_PATH, "w") as sf:
            sf.write(str(next_index))
        print("👑 TRANSMISSION SUCCESSFUL: Farcaster rotation briefing is Live on Warpcast!")
    else:
        print(f"❌ Transmission Failed: {res_text}")
except Exception as e:
    print(f"❌ Connection Dropped: Pipeline exception occurred: {str(e)}")
