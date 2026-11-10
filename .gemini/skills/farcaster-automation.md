---
name: farcaster-automation
description: "Manages Neynar API broadcasts, Farcaster frame actions, and daily campaign automation."
---
# Farcaster Automation Skill

When building or troubleshooting Farcaster integration:
1. Verify `FARCASTER_NEYNAR_API_KEY` and `NEYNAR_SIGNER_UUID` are configured in `.env`.
2. Test daily campaign slots using `node generate-posts.mjs [morning|midday|evening]`.
3. Embed valid URL targets (`https://web3-social-connect.web.app/`) inside payload arrays for rich previews.

