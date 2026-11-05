import express from 'express';
import Stripe from 'stripe';

const activeStripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
const stripe = new Stripe(activeStripeKey);

const SITE_URL = process.env.SITE_URL || 'https://web3-social-connect.web.app';
const PF = 'https://api.printful.com';
const CONFIRM = process.env.PRINTFUL_CONFIRM === 'true';

const SYNC_IDS = {
  'vintage-hoodie': 489337426,
  'classic-tee': 489337420,
  'dad-hat': 489337425,
  'black-glossy-mug': 489337428,
  'white-glossy-mug': 489337421,
  'stainless-tumbler': 489337430,
  'tapered-tumbler': 489337427,
  'copper-bottle': 489337419,
  'laptop-sleeve': 489337424,
  'soy-candle': 489337410,
};

const PRODUCTS = [
  {
    id: 'vintage-hoodie',
    name: 'Unisex Garment-Dyed Vintage Hoodie',
    blurb: 'Heavyweight vintage hoodie in G. Dyed Black Rock with custom chest artwork.',
    priceCents: 5400,
    image: `${SITE_URL}/store/hoodie.png`,
    variants: {
      'S': 5619140682,
      'M': 5619140683,
      'L': 5619140684,
      'XL': 5619140685,
      '2XL': 5619140686,
      '3XL': 5619140687,
    },
  },
  {
    id: 'classic-tee',
    name: 'Unisex Classic Tee',
    blurb: 'Comfortable classic fit cotton tee featuring signature chest artwork.',
    priceCents: 2800,
    image: `${SITE_URL}/store/tee.png`,
    variants: {
      'S': 5619140660,
      'M': 5619140661,
      'L': 5619140662,
      'XL': 5619140663,
      '2XL': 5619140664,
      '3XL': 5619140665,
      '4XL': 5619140666,
      '5XL': 5619140667,
    },
  },
  {
    id: 'dad-hat',
    name: 'Dad Hat',
    blurb: 'Unstructured classic black dad hat with embroidered front logo.',
    priceCents: 2400,
    image: `${SITE_URL}/store/hat.png`,
    variants: { 'ONE': 5619140681 },
  },
  {
    id: 'black-glossy-mug',
    name: 'Black Glossy Mug (15 oz)',
    blurb: 'Stunning 15 oz black glossy ceramic mug.',
    priceCents: 2000,
    image: `${SITE_URL}/store/black-mug.png`,
    variants: { '15 oz': 5619140679 },
  },
  {
    id: 'white-glossy-mug',
    name: 'White Glossy Mug',
    blurb: 'Classic ceramic glossy mug available in multiple sizes.',
    priceCents: 1800,
    image: `${SITE_URL}/store/white-mug.png`,
    variants: {
      '11 oz': 5619140668,
      '15 oz': 5619140669,
      '20 oz': 5619140670,
    },
  },
  {
    id: 'stainless-tumbler',
    name: 'Stainless Steel Tumbler (20 oz)',
    blurb: 'Insulated stainless steel tumbler for hot and cold beverages.',
    priceCents: 3000,
    image: `${SITE_URL}/store/tumbler.png`,
    variants: { '20 oz': 5619140680 },
  },
  {
    id: 'tapered-tumbler',
    name: 'Tapered Stainless Steel Tumbler (20 oz)',
    blurb: 'Sleek tapered tumbler design with secure lid.',
    priceCents: 3000,
    image: `${SITE_URL}/store/tapered-tumbler.png`,
    variants: { '20 oz': 5619140678 },
  },
  {
    id: 'copper-bottle',
    name: 'Copper Vacuum Insulated Bottle (22 oz)',
    blurb: 'Double-wall vacuum insulation keeps drinks cold or hot for hours.',
    priceCents: 3200,
    image: `${SITE_URL}/store/bottle.png`,
    variants: { '22 oz': 5619140659 },
  },
  {
    id: 'laptop-sleeve',
    name: 'Laptop Sleeve',
    blurb: 'Protective, lightweight laptop sleeve available in 13″ and 15″.',
    priceCents: 2600,
    image: `${SITE_URL}/store/sleeve.png`,
    variants: {
      '13″': 5619140671,
      '15″': 5619140672,
    },
  },
  {
    id: 'soy-candle',
    name: 'Scented Soy Candle',
    blurb: 'Hand-poured 9oz soy candle with White Sage and Lavender scent.',
    priceCents: 2200,
    image: `${SITE_URL}/store/candle.png`,
    variants: { '9 oz': 5619140658 },
  },
];

async function pf(endpoint, method = 'GET', body = null) {
  const token = (process.env.PRINTFUL_TOKEN || '').trim();
  const res = await fetch(`${PF}${endpoint}`, {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-PF-Store-Id': process.env.PRINTFUL_STORE_ID || ''
    },
    body: body ? JSON.stringify(body) : null
  });
  return res;
}

let thumbCache = { at: 0, map: {} };
async function getThumbs() {
  const fresh = Date.now() - thumbCache.at < 10 * 60 * 1000;
  if (fresh && Object.keys(thumbCache.map).length) return thumbCache.map;
  const r = await pf('/store/products?limit=100');
  if (!r.ok) return thumbCache.map;
  const data = await r.json();
  const result = data.result || [];
  thumbCache = { at: Date.now(), map: Object.fromEntries(result.map((p) => [p.id, p.thumbnail_url])) };
  return thumbCache.map;
}

export const storeRouter = express.Router();

storeRouter.get('/products', async (_req, res) => {
  const thumbs = await getThumbs().catch(() => ({}));
  res.json(
    PRODUCTS.map(({ id, name, blurb, priceCents, image, variants }) => ({
      id,
      name,
      blurb,
      priceCents,
      image: thumbs[SYNC_IDS[id]] || image,
      sizes: Object.keys(variants),
    }))
  );
});

storeRouter.post('/checkout', async (req, res) => {
  try {
    const { items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'No items provided' });
    }

    const lineItems = items.map(cartItem => {
      const product = PRODUCTS.find(p => p.id === cartItem.productId);
      if (!product) throw new Error(`Product not found: ${cartItem.productId}`);
      const variantId = product.variants[cartItem.size];
      if (!variantId) throw new Error(`Invalid size ${cartItem.size} for ${product.name}`);

      return {
        price_data: {
          currency: 'usd',
          product_data: {
            name: `${product.name} (${cartItem.size})`,
            images: [product.image],
          },
          unit_amount: product.priceCents,
        },
        quantity: cartItem.quantity || 1,
      };
    });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: `${SITE_URL}/?success=true`,
      cancel_url: `${SITE_URL}/?canceled=true`,
      metadata: {
        cart: JSON.stringify(items)
      },
      shipping_address_collection: {
        allowed_countries: ['US', 'CA', 'GB', 'AU', 'DE', 'FR']
      }
    });

    res.json({ url: session.url });
  } catch (e) {
    console.error('Checkout error:', e);
    res.status(500).json({ error: e.message });
  }
});

async function fulfill(sessionId) {
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['shipping_details'] });
  const cart = JSON.parse(session.metadata.cart);
  const shipping = session.shipping_details || session.customer_details;

  const items = cart.map(cartItem => {
    const product = PRODUCTS.find(p => p.id === cartItem.productId);
    const variantId = product.variants[cartItem.size];
    return {
      sync_variant_id: variantId,
      quantity: cartItem.quantity || 1
    };
  });

  const orderPayload = {
    recipient: {
      name: shipping.name,
      address1: shipping.address.line1,
      address2: shipping.address.line2 || '',
      city: shipping.address.city,
      state_code: shipping.address.state,
      country_code: shipping.address.country,
      zip: shipping.address.postal_code,
      email: session.customer_details?.email || ''
    },
    items
  };

  const pfRes = await pf(`/orders?confirm=${CONFIRM ? 1 : 0}`, 'POST', orderPayload);
  const pfData = await pfRes.json();
  if (!pfRes.ok) {
    throw new Error(`Printful order failed: ${JSON.stringify(pfData)}`);
  }
  console.log('[printful] Order pushed successfully');
}

async function handleWebhook(req, res) {
  let event;
  try {
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], webhookSecret);
  } catch (e) {
    console.error('[webhook-signature-error]', e.message);
    return res.status(400).json({ error: e.message });
  }

  if (event.type === 'checkout.session.completed' && event.data.object.metadata && event.data.object.metadata.cart) {
    try {
      await fulfill(event.data.object.id);
    } catch (e) {
      console.error('fulfill error', e);
      return res.status(500).send('retry');
    }
  }
  res.json({ received: true });
}

storeRouter.get('/printful/sync', async (_req, res) => {
  const r = await pf('/store/products');
  const data = await r.json();
  res.json(data);
});

export const storeWebhook = [express.raw({ type: 'application/json' }), handleWebhook];
