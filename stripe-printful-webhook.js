// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC
// Stripe Webhook -> Printful Automated Order Fulfillment
// =============================================================
import express from 'express';
import Stripe from 'stripe';
import fetch from 'node-fetch';

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const PRINTFUL_TOKEN = process.env.PRINTFUL_TOKEN?.trim().replace(/^["']|["']$/g, '');

router.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error(`❌ Webhook Signature Error: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle successful checkout payments
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    console.log(`💳 Payment Received for Session: ${session.id}`);

    const shipping = session.shipping_details;
    const recipient = shipping ? {
      name: shipping.name,
      address1: shipping.address.line1,
      address2: shipping.address.line2 || '',
      city: shipping.address.city,
      state_code: shipping.address.state,
      country_code: shipping.address.country,
      zip: shipping.address.postal_code,
      email: session.customer_details?.email
    } : null;

    if (recipient) {
      try {
        // Post fulfillment order directly to Printful
        const response = await fetch('https://api.printful.com/orders', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${PRINTFUL_TOKEN}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            recipient,
            items: [
              {
                // Printful Variant ID mapped from payment metadata or fallback catalog item
                variant_id: session.metadata?.printful_variant_id || 4011, 
                quantity: 1
              }
            ]
          })
        });

        const printfulData = await response.json();
        if (response.ok) {
          console.log(`📦 Printful Order Created Successfully! Order ID: ${printfulData.result.id}`);
        } else {
          console.error(`⚠️ Printful Order Failed: ${JSON.stringify(printfulData)}`);
        }
      } catch (err) {
        console.error(`❌ Fulfillment Execution Error: ${err.message}`);
      }
    }
  }

  res.json({ received: true });
});

export default router;
