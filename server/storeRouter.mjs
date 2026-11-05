// server/storeRouter.mjs
import express from 'express';
import Stripe from 'stripe';

const router = express.Router();

const rawStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
let cleanStripeKey = rawStripeKey.replace(/[^a-zA-Z0-9_]/g, '');
if (cleanStripeKey.length > 110 && cleanStripeKey.includes('hub')) cleanStripeKey = cleanStripeKey.split('hub')[0];
const stripe = cleanStripeKey ? new Stripe(cleanStripeKey) : null;

const SITE_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';

// Production Product Catalog with your verified Printful Variant IDs
const PRODUCTS = [
  {
    id: 'sa-tee',
    name: 'Self-Love Affirmation Tee',
    blurb: 'Soft cotton tee featuring front print (Black).',
    priceCents: 2800,
    image: `${SITE_URL}/store/sa-tee.png`,
    fileUrl: `${SITE_URL}/store/sa-print-design.png`,
    variants: {
      S: 4016,
      M: 4017,
      L: 4018,
      XL: 4019,
      '2XL': 4020
    }
  },
  {
    id: 'sa-hoodie',
    name: 'Socially Acceptable Hoodie',
    blurb: 'Heavyweight hoodie with self-affirmation chest artwork.',
    priceCents: 5400,
    image: `${SITE_URL}/store/sa-hoodie.png`,
    fileUrl: `${SITE_URL}/store/sa-print-design.png`,
    variants: {
      S: 7001,
      M: 7002,
      L: 7003,
      XL: 7004
    }
  },
  {
    id: 'sa-mug',
    name: 'Daily Affirmation Mug',
    blurb: 'Glossy 11 oz ceramic mug with daily self-love reminders.',
    priceCents: 1800,
    image: `${SITE_URL}/store/sa-mug.png`,
    fileUrl: `${SITE_URL}/store/sa-print-design.png`,
    variants: {
      ONE: 1001
    }
  }
];

// GET: Public product catalog
router.get('/products', (_req, res) => {
  res.json(PRODUCTS);
});

// POST: Create Stripe Checkout Session
router.post('/checkout', async (req, res) => {
  try {
    if (!stripe) return res.status(503).json({ error: 'Stripe payments not configured' });
    const { productId, size, shippingAddress } = req.body || {};

    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const variantId = product.variants[size];
    if (!variantId) return res.status(400).json({ error: 'Invalid or missing size selection' });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${product.name} (${size})`,
              images: [product.image]
            },
            unit_amount: product.priceCents
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      metadata: {
        productId: product.id,
        variantId: String(variantId),
        size: size,
        shippingName: shippingAddress?.name || 'Valued Customer',
        shippingAddressLine1: shippingAddress?.line1 || '',
        shippingCity: shippingAddress?.city || '',
        shippingState: shippingAddress?.state || '',
        shippingZip: shippingAddress?.zip || '',
        shippingCountry: shippingAddress?.country || 'US'
      },
      success_url: `${SITE_URL}/?success=true`,
      cancel_url: `${SITE_URL}/?canceled=true`
    });

    return res.json({ id: session.id, url: session.url });
  } catch (err) {
    console.error('[store-checkout] error:', err.message);
    return res.status(500).json({ error: 'Checkout creation failed' });
  }
});

// POST: Printful Webhook & Stripe Fulfillment Listener
export async function storeWebhookMiddleware(req, res) {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STORE_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    if (stripe && webhookSecret && sig) {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } else {
      event = JSON.parse(req.body.toString('utf8'));
    }
  } catch (err) {
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const meta = session.metadata || {};

    const variantId = Number(meta.variantId);
    if (variantId && process.env.PRINTFUL_TOKEN) {
      try {
        const pfPayload = {
          recipient: {
            name: meta.shippingName || 'Valued Customer',
            address1: meta.shippingAddressLine1 || '123 Sovereign Way',
            city: meta.shippingCity || 'Detroit',
            state_code: meta.shippingState || 'MI',
            country_code: meta.shippingCountry || 'US',
            zip: meta.shippingZip || '48201'
          },
          items: [{ variant_id: variantId, quantity: 1 }]
        };

        const pfRes = await fetch('https://api.printful.com/orders', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.PRINTFUL_TOKEN}`,
            'Content-Type': 'application/json',
            ...(process.env.PRINTFUL_STORE_ID ? { 'X-PF-Store-Id': process.env.PRINTFUL_STORE_ID } : {})
          },
          body: JSON.stringify(pfPayload)
        });

        const pfData = await pfRes.json();
        console.log('[printful] Order pushed successfully:', pfData);
      } catch (err) {
        console.error('[printful] Failed to create automated order:', err.message);
      }
    }
  }

  return res.json({ received: true });
}

export { router as storeRouter };
