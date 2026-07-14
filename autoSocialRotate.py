#!/usr/bin/env python3
import os
import sys
import json
import urllib.request
import urllib.error

# 🛰️ SET WORKSPACE DIRECTORY: Ensures cron can locate files perfectly
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
STATE_PATH = os.path.join(BASE_DIR, "social_rotation_state.txt")

# Load your private environment configurations programmatically
if os.path.exists(ENV_PATH):
    with open(ENV_PATH, "r") as f:
        for line in f:
            if "=" in line and not line.startswith("#"):
                key, val = line.strip().split("=", 1)
                os.environ[key] = val.replace('"', '').replace("'", "")

TOKEN = os.environ.get("MASTODON_ACCESS_TOKEN")
if not TOKEN:
    print("❌ Automation Aborted: MASTODON_ACCESS_TOKEN not found in environmental tracks.")
    sys.exit(1)

# 📚 THE INTELLECTUAL MARKETING ROTATION VAULT (Corrected to your real blog URL)
POSTS_POOL = [
    "🔱 RCS INFRASTRUCTURE BRIEFING: Real-World Asset (RWA) tokenization anchors digital capital to physical reality. Our verified gold ledger operates 24/7 on the Base Mainnet. Claim your technological sovereignty natively via our secure onboarding hub at https://geminidappcompanion.blogspot.com #RealWorldAssets #BaseNetwork #Web3",
    
    "🔱 RCS NODE BRIEFING: Don't navigate the digitized economy without an active parameter perimeter. Initialize our entry-level $25 SENTINEL upgrade to deploy local AI-driven monitoring networks with zero subscription overhead. Complete setup instructions and walkthrough logs are open live at https://geminidappcompanion.blogspot.com #Web3 #AI #Sovereignty",
    
    "🔱 RCS OPERATIONS LOGS: Traditional financial entries can be frozen or deleted by centralized servers. Our Sovereign Digital Blueprint ($49) hands you the full structural architecture to launch self-sovereign storefronts using Gatsby & Firebase. Study the framework at https://geminidappcompanion.blogspot.com #Blockchain #SmartContracts #OpenSource",
    
    "🔱 RCS TELEMETRY BRIEFING: Unlock real-time industrial logistics nodes. The Detroit Fleet Command Node ($100) provides direct, authenticated telemetry tracking configurations straight from our Silverado & RAM 2500/3500 transport fleets. Initialize your telemetry dashboard tracking channels via https://geminidappcompanion.blogspot.com #Logistics #Telemetry #RWA",
    
    "🔱 RCS AI BRIEFING: For some, the Web3 ecosystem is relatively new. Our digital gold asset engine uses automated, audited Smart Contracts to process transactions down to the exact gram on-chain—fully removing corporate middle-men. Learn how it works: https://geminidappcompanion.blogspot.com #GoldStandard #DeFi #Fintech"
]

# Track your current position in the rotation list to guarantee posts never duplicate sequentially
current_index = 0
if os.path.exists(STATE_PATH):
    try:
        with open(STATE_PATH, "r") as sf:
            current_index = int(sf.read().strip())
    except:
        current_index = 0

# Select post text and cycle the tracker forward
message = POSTS_POOL[current_index % len(POSTS_POOL)]
next_index = (current_index + 1) % len(POSTS_POOL)

print(f"📡 PREPARING ROTATION CONTENT INDEX [{current_index}]: streaming payload data fields...")

# Broadcast direct REST payload delivery utilizing built-in urllib
url = "https://mstdn.social/api/v1/statuses"
payload = json.dumps({"status": message, "visibility": "public"}).encode("utf-8")

req = urllib.request.Request(url, data=payload, method="POST")
req.add_header("Authorization", f"Bearer {TOKEN}")
req.add_header("Content-Type", "application/json")
req.add_header("User-Agent", "Mozilla/5.0")

try:
    with urllib.request.urlopen(req, timeout=15) as response:
        res_data = json.loads(response.read().decode("utf-8"))
        if "id" in res_data:
            with open(STATE_PATH, "w") as sf:
                sf.write(str(next_index))
            print("👑 TRANSMISSION SUCCESSFUL: Rotation briefing is Live on the decentralized social matrix!")
        else:
            print("❌ Transmission Dropped: Server rejected payload data.")
except urllib.error.HTTPError as e:
    print(f"❌ HTTP Error Code {e.code}: {e.read().decode('utf-8')}")
except Exception as e:
    print(f"❌ Connection Dropped: Pipeline exception occurred: {str(e)}")
