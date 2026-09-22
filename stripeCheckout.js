const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Map frontend product keys or IDs to your actual .env price variables
const PRICE_MAP = {
  'fleet-node': process.env.STRIPE_FLEET_NODE_PRICE_ID,          // $100.00
  'digital-blueprint': process.env.STRIPE_DIGITAL_BLUEPRINT_PRICE_ID, // $49.00
  'sentinel-init': process.env.STRIPE_SENTINEL_INIT_PRICE_ID       // $25.00
};

router.post('/create-checkout-session', async (req, res) => {
  try {
    const { productKey } = req.body;
    const priceId = PRICE_MAP[productKey];

    if (!priceId) {
      return res.status(400).json({ error: 'Invalid product selection.' });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: 'payment',
      success_url: `${req.protocol}://${req.get('host')}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${req.protocol}://${req.get('host')}/cancel`,
    });

    res.json({ url: session.url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
