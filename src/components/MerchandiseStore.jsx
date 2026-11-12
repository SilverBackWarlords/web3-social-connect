import { useEffect, useState, useRef } from 'react';

const API = import.meta.env.VITE_API_BASE || 'https://web3-social-connect.onrender.com';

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
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 18, minHeight: '850px' },
  card: { background: '#0b1220', border: '1px solid #1e293b', borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' },
  img: { width: '100%', aspectRatio: '1 / 1', objectFit: 'contain', background: '#fff', display: 'block' },
  body: { padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 },
  name: { margin: 0, fontSize: 15, fontWeight: 600, color: '#f8fafc' },
  price: { color: '#38bdf8', fontSize: 18, fontWeight: 700 },
  select: { width: '100%', padding: 9, borderRadius: 8, background: '#0f172a', color: '#f8fafc', border: '1px solid #334155' },
  btn: { width: '100%', padding: 12, border: 0, borderRadius: 10, background: '#0070ba', color: '#fff', fontWeight: 700, cursor: 'pointer' },
  err: { padding: '10px 14px', borderRadius: 10, background: '#3b0d0d', border: '1px solid #dc2626', color: '#fecaca', marginBottom: 16 },
  successBox: { padding: 24, borderRadius: 14, background: '#052e16', border: '1px solid #166534', color: '#bbf7d0', textAlign: 'center', marginBottom: 24 }
};

function ProductCard({ p, index, onError, onOrderSuccess }) {
  const [vid, setVid] = useState(String(p.variants[0].id));
  const [busy, setBusy] = useState(false);
  const gpayContainerRef = useRef(null);
  const v = p.variants.find((x) => String(x.id) === vid) || p.variants[0];

  const webpImage = p.image ? p.image.replace(/\.png$/, '.webp') : '';

  const buyWithPaypal = async () => {
    setBusy(true);
    onError('');
    try {
      const { url } = await call('/api/merch/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId: Number(v.id), quantity: 1 }),
      });
      window.location.href = url;
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  };

  useEffect(() => {
    let active = true;

    const renderGPayButton = () => {
      if (!window.google?.payments?.api || !gpayContainerRef.current) return;

      const paymentsClient = new window.google.payments.api.PaymentsClient({
        environment: 'TEST',
        merchantInfo: {
          merchantId: 'BCR2DN6DWL4NDOR2',
          merchantName: 'RCS Distribution and Retail, LLC'
        }
      });

      const allowedPaymentMethods = [{
        type: 'CARD',
        parameters: {
          allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
          allowedCardNetworks: ['AMEX', 'DISCOVER', 'MASTERCARD', 'VISA']
        },
        tokenizationSpecification: {
          type: 'PAYMENT_GATEWAY',
          parameters: {
            'gateway': 'braintree',
            'braintree:apiVersion': 'v1',
            'braintree:sdkVersion': '3.96.0',
            'braintree:merchantId': 'BCR2DN6DWL4NDOR2'
          }
        }
      }];

      paymentsClient.isReadyToPay({
        apiVersion: 2,
        apiVersionMinor: 0,
        allowedPaymentMethods: allowedPaymentMethods
      }).then((response) => {
        if (response.result && active && gpayContainerRef.current) {
          gpayContainerRef.current.innerHTML = '';

          const button = paymentsClient.createButton({
            buttonColor: 'default',
            buttonType: 'buy',
            buttonSizeMode: 'fill',
            onClick: () => {
              paymentsClient.loadPaymentData({
                apiVersion: 2,
                apiVersionMinor: 0,
                allowedPaymentMethods: allowedPaymentMethods,
                transactionInfo: {
                  totalPriceStatus: 'FINAL',
                  totalPrice: String(v.price),
                  currencyCode: 'USD',
                  countryCode: 'US'
                },
                merchantInfo: {
                  merchantId: 'BCR2DN6DWL4NDOR2',
                  merchantName: 'RCS Distribution and Retail, LLC'
                }
              }).then(() => {
                onOrderSuccess({
                  productName: p.name,
                  price: v.price,
                  orderId: 'RCS-TEST-' + Math.floor(100000 + Math.random() * 900000)
                });
              }).catch((err) => console.error('GPay Error:', err));
            }
          });

          gpayContainerRef.current.appendChild(button);
        }
      }).catch((err) => console.error('Google Pay Readiness Error:', err));
    };

    const timer = setTimeout(() => {
      if (window.google?.payments?.api) {
        renderGPayButton();
      }
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [v.price, p.name, onOrderSuccess]);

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
          <select style={S.select} value={vid} onChange={(e) => setVid(e.target.value)} aria-label={`Options for ${p.name}`}>
            {p.variants.map((x) => (
              <option key={x.id} value={String(x.id)}>{optionLabel(p, x)} - ${x.price}</option>
            ))}
          </select>
        )}
        
        <button type="button" style={{ ...S.btn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={buyWithPaypal}>
          {busy ? 'Starting secure checkout...' : 'Buy with PayPal'}
        </button>
        
        <div 
          ref={gpayContainerRef} 
          style={{ width: '100%', height: '44px', marginTop: '4px', display: 'block' }} 
        />
      </div>
    </article>
  );
}

export default function MerchandiseStore() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);

  useEffect(() => {
    if (!document.querySelector('script[src="https://pay.google.com/gp/p/js/pay.js"]')) {
      const script = document.createElement('script');
      script.src = 'https://pay.google.com/gp/p/js/pay.js';
      script.async = true;
      document.head.appendChild(script);
    }

    // Try fetching instant local snapshot first for immediate render
    fetch('/merch-snapshot.json')
      .then((res) => res.json())
      .then((snapshot) => setData(snapshot))
      .catch(() => {})
      .finally(() => {
        // Fetch fresh data from live Render backend in background
        call('/api/merch/products')
          .then((live) => setData(live))
          .catch(() => {
            if (!data) setError('Store is waking up. Please refresh in a few seconds.');
          });
      });
  }, []);

  return (
    <section style={{ minHeight: data ? undefined : 1400 }}>
      <h2 style={{ margin: '0 0 6px', color: '#f8fafc' }}>Sovereign Merchandise</h2>
      <p style={{ margin: '0 0 18px', color: '#94a3b8' }}>
        Secure checkout with PayPal & Google Pay. Printed and shipped by Printful.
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
              onError={setError} 
              onOrderSuccess={setCompletedOrder} 
            />
          ))}
        </div>
      )}
    </section>
  );
}
