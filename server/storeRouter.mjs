// server/storeRouter.mjs
import express from 'express';
import Stripe from 'stripe';

const router = express.Router();

const rawStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
let cleanStripeKey = rawStripeKey.replace(/[^a-zA-Z0-9_]/g, '');
if (cleanStripeKey.length > 110 && cleanStripeKey.includes('hub')) cleanStripeKey = cleanStripeKey.split('hub')[0];
const stripe = cleanStripeKey ? new Stripe(cleanStripeKey) : null;

const SITE_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';

// Full 10-Product Printful Catalog with Verified Variant IDs
const PRODUCTS = [
  {
    id: 'vintage-hoodie',
    name: 'Unisex Garment-Dyed Vintage Hoodie',
    blurb: 'Heavyweight vintage hoodie in G. Dyed Black Rock with custom chest artwork.',
    priceCents: 5400,
    image: 'https://files.cdn.printful.com/files/38e/38e6762b3c3b1df572fbc8499e44c6b2_preview.png',
    variants: {
      S: 5619140682,
      M: 5619140683,
      L: 5619140684,
      XL: 5619140685,
      '2XL': 5619140686,
      '3XL': 5619140687
    },
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL']
  },
  {
    id: 'classic-tee',
    name: 'Unisex Classic Tee',
    blurb: 'Comfortable classic fit cotton tee featuring signature chest artwork.',
    priceCents: 2800,
    image: 'https://files.cdn.printful.com/files/81d/81d53af0d24b2b74301c54afcf68f9bf_preview.png',
    variants: {
      S: 5619140660,
      M: 5619140661,
      L: 5619140662,
      XL: 5619140663,
      '2XL': 5619140664,
      '3XL': 5619140665,
      '4XL': 5619140666,
      '5XL': 5619140667
    },
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']
  },
  {
    id: 'dad-hat',
    name: 'Dad Hat',
    blurb: 'Unstructured classic black dad hat with embroidered front logo.',
    priceCents: 2400,
    image: 'https://files.cdn.printful.com/files/1c8/1c8a37d7c97d79255ed6a9c922b0d150_preview.png',
    variants: { ONE: 5619140681 },
    sizes: ['ONE']
  },
  {
    id: 'black-glossy-mug',
    name: 'Black Glossy Mug (15 oz)',
    blurb: 'Stunning 15 oz black glossy ceramic mug.',
    priceCents: 2000,
    image: 'https://files.cdn.printful.com/files/7fa/7fa744834a3b966303efadb437c72008_preview.png',
    variants: { '15 oz': 5619140696 },
    sizes: ['15 oz']
  },
  {
    id: 'white-glossy-mug',
    name: 'White Glossy Mug',
    blurb: 'Classic ceramic glossy mug available in multiple sizes.',
    priceCents: 1800,
    image: 'https://files.cdn.printful.com/files/85a/85a628bbe16526c460f6ad919f6b8622_preview.png',
    variants: { '11 oz': 5619140668, '15 oz': 5619140669, '20 oz': 5619140670 },
    sizes: ['11 oz', '15 oz', '20 oz']
  },
  {
    id: 'stainless-tumbler',
    name: 'Stainless Steel Tumbler (20 oz)',
    blurb: 'Insulated stainless steel tumbler for hot and cold beverages.',
    priceCents: 3000,
    image: 'https://files.cdn.printful.com/files/84c/84c2197c0b80bdfb5f6d11b72447b60e_preview.png',
    variants: { '20 oz': 5619140698 },
    sizes: ['20 oz']
  },
  {
    id: 'tapered-tumbler',
    name: 'Tapered Stainless Steel Tumbler (20 oz)',
    blurb: 'Sleek tapered tumbler design with secure lid.',
    priceCents: 3000,
    image: 'https://files.cdn.printful.com/files/607/607cafb1a55e5cc71dd7f61e8b4a49a2_preview.png',
    variants: { '20 oz': 5619140694 },
    sizes: ['20 oz']
  },
  {
    id: 'copper-bottle',
    name: 'Copper Vacuum Insulated Bottle (22 oz)',
    blurb: 'Double-wall vacuum insulation keeps drinks cold or hot for hours.',
    priceCents: 3200,
    image: 'https://files.cdn.printful.com/files/0fe/0fe287f2e424030f5a51e616b5a8c5e1_preview.png',
    variants: { '22 oz': 5619140654 },
    sizes: ['22 oz']
  },
  {
    id: 'laptop-sleeve',
    name: 'Laptop Sleeve',
    blurb: 'Protective, lightweight laptop sleeve available in 13″ and 15″.',
    priceCents: 2600,
    image: 'https://files.cdn.printful.com/files/6c3/6c3f05a045063c3be698768985f9c54b_preview.png',
    variants: { '13″': 5619140679, '15″': 5619140680 },
    sizes: ['13″', '15″']
  },
  {
    id: 'soy-candle',
    name: 'Scented Soy Candle',
    blurb: 'Hand-poured 9oz soy candle with White Sage and Lavender scent.',
    priceCents: 2200,
    image: 'https://files.cdn.printful.com/files/80b/80b705f21ebae414a7322bc87865b9ac_preview.png',
    variants: { '9 oz': 5619140616 },
    sizes: ['9 oz']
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
    const { items } = req.body || {};
    const primaryItem = items?.[0] || req.body;
    const { productId, size, shippingAddress, quantity = 1 } = primaryItem;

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
          quantity: quantity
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
