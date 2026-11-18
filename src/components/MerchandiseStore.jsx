import { useEffect, useState, useRef } from 'react';

const API = import.meta.env.VITE_PAYPAL_API_BASE || 'https://web3-social-connect.onrender.com';
const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_TRACKING_ID || '';

async function call(path, opts) {
  const r = await fetch(API + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

const optionLabel = (p, v) => {
  const rest = v.name.startsWith(p.name) ? v.name.slice(p.name.length).replace(/^\s*\/\s*/, '') : v.name;
  return rest || 'Standard';
};

const S = {
  container: { width: '100%', maxWidth: '1200px', margin: '0 auto', padding: '0 12px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '16px', paddingBottom: '40px' },
  card: { background: '#0b1220', border: '1px solid #1e293b', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' },
  img: { width: '100%', aspectRatio: '1 / 1', objectFit: 'contain', background: '#ffffff', display: 'block' },
  body: { padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 },
  name: { margin: 0, fontSize: '14px', fontWeight: 600, color: '#f8fafc', lineHeight: '1.3' },
  price: { color: '#38bdf8', fontSize: '16px', fontWeight: 700 },
  select: { width: '100%', padding: '8px', borderRadius: '8px', background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', fontSize: '13px' },
  gpayWrap: { width: '100%', minHeight: '44px', marginTop: 'auto', paddingTop: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center' },
  err: { padding: '10px 14px', borderRadius: '10px', background: '#3b0d0d', border: '1px solid #dc2626', color: '#fecaca', marginBottom: '16px' },
  successBox: { padding: '24px', borderRadius: '14px', background: '#052e16', border: '1px solid #166534', color: '#bbf7d0', textAlign: 'center', marginBottom: '24px' }
};

function ProductCard({ p, index, shippingUsd, onOrderSuccess, onOrderError }) {
  const [vid, setVid] = useState(String(p.variants[0].id));
  const [processing, setProcessing] = useState(false);
  const gpayContainerRef = useRef(null);
  const v = p.variants.find((x) => String(x.id) === vid) || p.variants[0];

  const webpImage = p.image ? p.image.replace(/\.png$/, '.webp') : '';
  const totalAmount = (Number(v.price) + Number(shippingUsd || 0)).toFixed(2);

  useEffect(() => {
    let active = true;

    const renderGPayButton = () => {
      if (!window.google?.payments?.api || !gpayContainerRef.current) return;

      try {
        const paymentsClient = new window.google.payments.api.PaymentsClient({
          environment: 'PRODUCTION'
        });

        const allowedPaymentMethods = [{
          type: 'CARD',
          parameters: {
            allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
            allowedCardNetworks: ['AMEX', 'DISCOVER', 'MASTERCARD', 'VISA'],
            billingAddressRequired: true,
            billingAddressParameters: {
              format: 'FULL'
            }
          },
          tokenizationSpecification: {
            type: 'PAYMENT_GATEWAY',
            parameters: {
              'gateway': 'paypal',
              'gatewayMerchantId': 'RCS Distribution and Retail, LLC'
            }
          }
        }];

        paymentsClient.isReadyToPay({
          apiVersion: 2,
          apiVersionMinor: 0,
          allowedPaymentMethods
        }).then((response) => {
          if (response.result && active && gpayContainerRef.current) {
            gpayContainerRef.current.innerHTML = '';

            const button = paymentsClient.createButton({
              buttonColor: 'white',
              buttonType: 'buy',
              buttonRadius: 4,
              buttonBorderType: 'default_border',
              buttonSizeMode: 'fill',
              onClick: () => {
                if (processing) return;
                onOrderError('');

                // Track Add to Cart and Begin Checkout in GA4 funnel
                if (typeof window.gtag === 'function') {
                  window.gtag('event', 'add_to_cart', {
                    currency: 'USD',
                    value: totalAmount,
                    items: [{ item_id: String(v.id), item_name: p.name, price: v.price, quantity: 1 }]
                  });
                  window.gtag('event', 'begin_checkout', {
                    currency: 'USD',
                    value: totalAmount,
                    items: [{ item_id: String(v.id), item_name: p.name, price: v.price, quantity: 1 }]
                  });
                }

                paymentsClient.loadPaymentData({
                  apiVersion: 2,
                  apiVersionMinor: 0,
                  allowedPaymentMethods,
                  transactionInfo: {
                    totalPriceStatus: 'FINAL',
                    totalPrice: totalAmount,
                    currencyCode: 'USD',
                    countryCode: 'US',
                    checkoutOption: 'COMPLETE_IMMEDIATE_PURCHASE'
                  },
                  merchantInfo: {
                    merchantId: 'BCR2DN6DWL4NDOR2',
                    merchantName: 'RCS Distribution and Retail, LLC'
                  },
                  emailRequired: true,
                  shippingAddressRequired: true,
                  shippingAddressParameters: {
                    phoneNumberRequired: true,
                    allowedCountryCodes: [
                      // North America
                      'US', 'CA', 'MX', 'CR', 'PA', 'PR',
                      // Europe
                      'GB', 'FR', 'DE', 'IT', 'ES', 'NL', 'BE', 'AT', 'CH', 'SE', 'NO', 'DK', 'FI',
                      'PL', 'CZ', 'IE', 'PT', 'GR', 'RO', 'SK', 'HU', 'LV', 'LT', 'EE', 'LU', 'HR',
                      'BG', 'SI',
                      // Asia-Pacific
                      'AU', 'NZ', 'JP', 'KR', 'IN', 'SG', 'MY', 'ID', 'PH', 'TH', 'VN', 'HK', 'TW',
                      // Latin America
                      'BR', 'AR', 'CL', 'CO', 'PE', 'EC', 'PY', 'UY',
                      // Middle East & Africa
                      'AE', 'SA', 'IL', 'ZA', 'EG', 'KW', 'QA', 'BH', 'JO', 'NG', 'KE', 'OM'
                    ]
                  }
                }).then(async (paymentData) => {
                  setProcessing(true);
                  try {
                    const result = await call('/api/merch/paypal-gpay-checkout', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        variantId: v.id,
                        productName: p.name,
                        amount: totalAmount,
                        paymentData
                      })
                    });

                    const orderId = result.orderId || ('RCS-' + Date.now());

                    // Track successful Purchase in GA4 funnel
                    if (typeof window.gtag === 'function') {
                      window.gtag('event', 'purchase', {
                        transaction_id: orderId,
                        value: totalAmount,
                        currency: 'USD',
                        items: [{ item_id: String(v.id), item_name: p.name, price: v.price, quantity: 1 }]
                      });
                    }

                    onOrderSuccess({
                      productName: p.name,
                      price: totalAmount,
                      orderId: orderId
                    });
                  } catch (apiErr) {
                    onOrderError(apiErr.message || 'Payment authorization failed.');
                  } finally {
                    setProcessing(false);
                  }
                }).catch((err) => {
                  if (err.statusCode !== 'CANCELED') {
                    console.error('GPay Error:', err);
                    onOrderError('Google Pay checkout could not be completed.');
                  }
                });
              }
            });

            gpayContainerRef.current.appendChild(button);
          }
        }).catch((err) => console.error('Google Pay Readiness Error:', err));
      } catch (e) {
        console.error('GPay Init Exception:', e);
      }
    };

    const timer = setTimeout(() => {
      if (window.google?.payments?.api) {
        renderGPayButton();
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [v.id, v.price, totalAmount, p.name, processing, onOrderSuccess, onOrderError]);

  return (
    <article style={S.card}>
      <img
        src={webpImage}
        alt={p.name}
        width={400}
        height={400}
        loading={index === 0 ? "eager" : "lazy"}
        fetchPriority={index === 0 ? "high" : "auto"}
        style={S.img}
      />
      <div style={S.body}>
        <h3 style={S.name}>{p.name}</h3>
        <div style={S.price}>${v.price} USD</div>
        {p.variants.length > 1 && (
          <select
            id={`variant-select-${p.id}`}
            name={`variant-${p.id}`}
            style={S.select}
            value={vid}
            onChange={(e) => setVid(e.target.value)}
            aria-label={`Options for ${p.name}`}
          >
            {p.variants.map((x) => (
              <option key={x.id} value={String(x.id)}>{optionLabel(p, x)} - ${x.price}</option>
            ))}
          </select>
        )}

        <div ref={gpayContainerRef} style={S.gpayWrap} />
      </div>
    </article>
  );
}

export default function MerchandiseStore() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);

  useEffect(() => {
    // Inject Google Analytics script dynamically if VITE_GA_TRACKING_ID is configured in .env
    if (GA_MEASUREMENT_ID && !document.querySelector(`script[src*="googletagmanager.com/gtag/js"]`)) {
      const gaScript1 = document.createElement('script');
      gaScript1.async = true;
      gaScript1.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
      document.head.appendChild(gaScript1);

      const gaScript2 = document.createElement('script');
      gaScript2.innerHTML = `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', '${GA_MEASUREMENT_ID}');
      `;
      document.head.appendChild(gaScript2);
    }

    if (!document.querySelector('script[src="https://pay.google.com/gp/p/js/pay.js"]')) {
      const script = document.createElement('script');
      script.src = 'https://pay.google.com/gp/p/js/pay.js';
      script.async = true;
      document.head.appendChild(script);
    }

    fetch('/merch-snapshot.json')
      .then((res) => res.json())
      .then((snapshot) => setData(snapshot))
      .catch(() => {})
      .finally(() => {
        call('/api/merch/products')
          .then((live) => setData(live))
          .catch(() => {
            if (!data) setError('Store is waking up. Please refresh in a few seconds.');
          });
      });
  }, []);

  return (
    <div style={S.container}>
      <section>
        <h2 style={{ margin: '0 0 6px', color: '#f8fafc', fontSize: '22px' }}>Sovereign Merchandise</h2>
        <p style={{ margin: '0 0 18px', color: '#94a3b8', fontSize: '14px' }}>
          Secure checkout with Google Pay. Printed and shipped by Printful.
          {data && Number(data.shippingUsd) > 0 ? ` Flat-rate shipping of $${data.shippingUsd} is added at checkout.` : ''}
        </p>

        {completedOrder && (
          <div style={S.successBox}>
            <h3 style={{ margin: '0 0 8px', fontSize: 20 }}>🎉 Order Confirmed!</h3>
            <p style={{ margin: '0 0 4px' }}>Thank you for your purchase from RCS Distribution and Retail, LLC.</p>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#86efac' }}>Order Number: <strong>{completedOrder.orderId}</strong></p>
            <p style={{ margin: '0 0 16px' }}>Item: {completedOrder.productName} (${completedOrder.price} USD)</p>
            <button
              onClick={() => setCompletedOrder(null)}
              style={{ padding: '8px 16px', background: '#166534', color: '#fff', border: 0, borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}
            >
              Back to Store
            </button>
          </div>
        )}

        {error && <div style={S.err} role="alert">{error}</div>}
        {!data && !error && <p style={{ color: '#94a3b8' }}>Loading products...</p>}
        {data && (
          <div style={S.grid}>
            {data.products.map((p, index) => (
              <ProductCard
                key={p.id}
                p={p}
                index={index}
                shippingUsd={data.shippingUsd}
                onOrderSuccess={setCompletedOrder}
                onOrderError={setError}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
