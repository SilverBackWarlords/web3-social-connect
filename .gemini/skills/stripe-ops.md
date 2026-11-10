---
name: stripe-ops
description: "Handles Stripe API checkouts, product metadata validation, and webhook verification."
---
# Stripe Operations Skill

When working on Stripe payment logic:
1. Ensure products specify descriptive metadata (`item_name`, `entity`, `user_id`).
2. Always isolate micro-fee items ($0.75 passes) from physical merchandise checkouts ($75.00 1g gold bars).
3. Validate secret keys strictly against `.env` (`STRIPE_SECRET_KEY`).
