// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC
// PayPal / Braintree Success -> Printful Automated Order Fulfillment
// =============================================================
import express from 'express';
import fetch from 'node-fetch';

const router = express.Router();
const PRINTFUL_TOKEN = process.env.PRINTFUL_TOKEN?.trim().replace(/^["']|["']$/g, '');

// Endpoint called when PayPal/Braintree payment succeeds on the frontend
router.post('/api/orders/fulfill-paypal', async (req, res) => {
  try {
    const { orderDetails, recipient, variantId } = req.body || {};

    console.log(`💳 PayPal/Braintree Payment Confirmed for Order:`, orderDetails?.id || 'TEST-ORDER');

    if (!recipient || !recipient.address1) {
      return res.status(400).json({ success: false, error: 'Recipient shipping address is required.' });
    }

    // Post fulfillment order directly to Printful
    const response = await fetch('https://api.printful.com/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${PRINTFUL_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        recipient: {
          name: recipient.name,
          address1: recipient.address1,
          address2: recipient.address2 || '',
          city: recipient.city,
          state_code: recipient.state_code,
          country_code: recipient.country_code || 'US',
          zip: recipient.zip,
          email: recipient.email
        },
        items: [
          {
            variant_id: variantId || 4011, // Fallback Printful variant ID
            quantity: 1
          }
        ]
      })
    });

    const printfulData = await response.json();
    if (response.ok) {
      console.log(`📦 Printful Order Created Successfully via PayPal! Order ID: ${printfulData.result.id}`);
      return res.json({ success: true, printfulOrderId: printfulData.result.id });
    } else {
      console.error(`⚠️ Printful Order Failed: ${JSON.stringify(printfulData)}`);
      return res.status(500).json({ success: false, error: printfulData });
    }
  } catch (err) {
    console.error(`❌ Fulfillment Execution Error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
