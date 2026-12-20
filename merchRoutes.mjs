import fs from 'node:fs';

const PRODUCTS = JSON.parse(
  fs.readFileSync(new URL('./products.printful.json', import.meta.url), 'utf8')
);

const FRONTEND = (
  process.env.FRONTEND_URL || 'https://silverbackwarlords.github.io'
).trim();

const toCents = (s) => Math.round(parseFloat(s) * 100);
const usd = (c) => (c / 100).toFixed(2);

function getShippingCents(countryCode) {
  const code = String(countryCode || 'US').trim().toUpperCase();
  if (code === 'US' || code === 'USA') return 500;
  if (code === 'CA' || code === 'CAN') return 850;
  return 1299;
}

const variantIndex = new Map();
for (const p of PRODUCTS) {
  for (const v of p.variants) {
    variantIndex.set(String(v.sync_variant_id), { product: p, variant: v });
  }
}

function buildRecipientFromShipping(shippingDetails = {}) {
  return {
    name: String(shippingDetails.fullName || shippingDetails.name || '').trim(),
    address1: String(shippingDetails.address1 || shippingDetails.street || '').trim(),
    address2: String(shippingDetails.address2 || '').trim(),
    city: String(shippingDetails.city || '').trim(),
    state_code: String(shippingDetails.state || shippingDetails.state_code || '').trim(),
    country_code: String(
      shippingDetails.country || shippingDetails.countryCode || 'US'
    )
      .trim()
      .toUpperCase(),
    zip: String(shippingDetails.zip || shippingDetails.postalCode || '').trim(),
    email: String(shippingDetails.email || '').trim(),
  };
}

async function submitPrintfulOrder({ getPrintfulToken, externalId, recipient, variantId, qty }) {
  const printfulToken = typeof getPrintfulToken === 'function' ? getPrintfulToken() : '';
  if (!printfulToken) {
    console.warn('[merch] Printful token missing; skipping fulfillment.');
    return { fulfillment: 'skipped', reason: 'missing_token' };
  }

  const confirm = process.env.PRINTFUL_CONFIRM === 'true';
  const pf = await fetch(`https://api.printful.com/orders?confirm=${confirm}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${printfulToken}`,
      'X-PF-Store-Id': process.env.PRINTFUL_STORE_ID,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      external_id: externalId,
      recipient,
      items: [{ sync_variant_id: Number(variantId), quantity: qty }],
    }),
  });

  const pfBody = await pf.json().catch(() => ({}));
  if (!pf.ok) {
    console.error(`[merch] PRINTFUL FAILED for order ${externalId}:`, pf.status, JSON.stringify(pfBody));
    return { fulfillment: 'failed' };
  }

  console.log(
    `[merch] Printful order ${pfBody.result?.id} created (${confirm ? 'confirmed' : 'draft'}) for ${externalId}`
  );
  return { fulfillment: confirm ? 'submitted' : 'draft', printfulOrderId: pfBody.result?.id };
}

export function registerMerchRoutes(app, { getPayPalAccessToken, paypalBase, getPrintfulToken }) {
  app.get('/api/merch/products', (req, res) => {
    const countryCode = String(req.query?.country || 'US').trim().toUpperCase();
    const shippingCents = getShippingCents(countryCode);
    res.json({
      shippingUsd: usd(shippingCents),
      products: PRODUCTS.map((p) => ({
        id: p.id,
        name: p.name,
        image: p.image,
        variants: p.variants
          .filter((v) => v.available)
          .map((v) => ({ id: v.sync_variant_id, name: v.name, price: v.price })),
      })).filter((p) => p.variants.length),
    });
  });

  app.post('/api/merch/create-order', async (req, res) => {
    try {
      const entry = variantIndex.get(String(req.body?.variantId));
      if (!entry || !entry.variant.available) {
        return res.status(400).json({ error: 'Unknown or unavailable item.' });
      }
      const countryCode = String(
        req.body?.countryCode || req.body?.shippingDetails?.country || 'US'
      )
        .trim()
        .toUpperCase();
      const shippingCents = getShippingCents(countryCode);
      const qty = Math.min(Math.max(parseInt(req.body?.quantity, 10) || 1, 1), 10);
      const unit = toCents(entry.variant.price);
      const itemTotal = unit * qty;
      const total = itemTotal + shippingCents;
      const token = await getPayPalAccessToken();

      const r = await fetch(`${paypalBase}/v2/checkout/orders`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              custom_id: `${entry.variant.sync_variant_id}:${qty}:${countryCode}`,
              amount: {
                currency_code: 'USD',
                value: usd(total),
                breakdown: {
                  item_total: { currency_code: 'USD', value: usd(itemTotal) },
                  shipping: { currency_code: 'USD', value: usd(shippingCents) },
                },
              },
              items: [
                {
                  name: entry.variant.name.slice(0, 127),
                  unit_amount: { currency_code: 'USD', value: usd(unit) },
                  quantity: String(qty),
                  category: 'PHYSICAL_GOODS',
                },
              ],
            },
          ],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: 'RCS Distribution and Retail',
                shipping_preference: 'GET_FROM_FILE',
                user_action: 'PAY_NOW',
                return_url: `${FRONTEND}/store.html`,
                cancel_url: `${FRONTEND}/store.html`,
              },
            },
          },
        }),
      });
      const order = await r.json();
      const link = order.links?.find((l) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
      if (!r.ok || !link) {
        console.error('[merch] create-order failed:', r.status, JSON.stringify(order));
        return res.status(502).json({ error: 'Could not start PayPal checkout.' });
      }
      console.log(
        `[merch] order ${order.id} created for variant ${entry.variant.sync_variant_id} x${qty} (${countryCode})`
      );
      res.json({ id: order.id, url: link });
    } catch (err) {
      console.error('[merch] create-order exception:', err.message);
      res.status(500).json({ error: 'Server error starting checkout.' });
    }
  });

  app.post('/api/merch/paypal-gpay-checkout', async (req, res) => {
    try {
      const { variantId, productKey, paymentData, shippingDetails, countryCode, quantity } =
        req.body || {};
      const resolvedId = String(variantId || productKey || '');
      const entry = variantIndex.get(resolvedId);
      const token = paymentData?.paymentMethodData?.tokenizationData?.token;

      if (!token) {
        return res.status(400).json({ error: 'Missing Google Pay payment token.' });
      }

      // Temporary test-only path for Google Pay review screenshots (remove before live GPay capture)
      const isExampleToken =
        typeof token === 'string' &&
        (token.includes('example') || token.startsWith('{"signedMessage"'));

      if (isExampleToken && process.env.ALLOW_GPAY_TEST_CHECKOUT === 'true') {
        const orderId = `GPAY-TEST-${Date.now()}`;
        console.log(`[merch] accepted Google Pay TEST token for ${orderId}`);
        return res.json({
          ok: true,
          testMode: true,
          fulfillment: 'skipped',
          orderId,
        });
      }

      if (!entry || !entry.variant.available) {
        return res.status(400).json({ error: 'Unknown or unavailable item.' });
      }

      // Production Google Pay token decryption/gateway verification must happen server-side
      // via your configured PSP before submitting a real Printful order.
      return res.status(501).json({
        error:
          'Production Google Pay server-side gateway verification is not configured yet.',
      });
    } catch (err) {
      console.error('[merch] paypal-gpay-checkout exception:', err.message);
      res.status(500).json({ error: 'Server error processing Google Pay checkout.' });
    }
  });

  app.post('/api/merch/capture', async (req, res) => {
    try {
      const orderID = String(req.body?.orderID || '');
      if (!/^[A-Z0-9]{10,25}$/i.test(orderID)) {
        return res.status(400).json({ error: 'Bad order id.' });
      }
      const token = await getPayPalAccessToken();
      const r = await fetch(`${paypalBase}/v2/checkout/orders/${orderID}/capture`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      const data = await r.json();
      if (!r.ok) {
        if (JSON.stringify(data).includes('ORDER_ALREADY_CAPTURED')) {
          return res.json({ ok: true, alreadyCaptured: true });
        }
        console.error('[merch] capture failed:', r.status, JSON.stringify(data));
        return res.status(502).json({ error: 'Payment could not be completed.' });
      }
      if (data.status !== 'COMPLETED') {
        return res.status(402).json({ error: `Payment not completed (${data.status}).` });
      }

      const pu = data.purchase_units?.[0];
      const cap = pu?.payments?.captures?.[0];
      const [variantId, qtyRaw] = String(cap?.custom_id || pu?.custom_id || '').split(':');
      const qty = parseInt(qtyRaw, 10) || 1;
      const a = pu?.shipping?.address || {};
      const payer = data.payer || {};
      const recipient = {
        name:
          pu?.shipping?.name?.full_name ||
          `${payer.name?.given_name || ''} ${payer.name?.surname || ''}`.trim(),
        address1: a.address_line_1,
        address2: a.address_line_2 || '',
        city: a.admin_area_2,
        state_code: a.admin_area_1,
        country_code: a.country_code,
        zip: a.postal_code,
        email: payer.email_address,
      };
      console.log(`[merch] payment captured for ${orderID}; sending to Printful...`);

      const pfResult = await submitPrintfulOrder({
        getPrintfulToken,
        externalId: orderID,
        recipient,
        variantId,
        qty,
      });

      res.json({ ok: true, ...pfResult });
    } catch (err) {
      console.error('[merch] capture exception:', err.message);
      res.status(500).json({ error: 'Server error confirming payment.' });
    }
  });
}
