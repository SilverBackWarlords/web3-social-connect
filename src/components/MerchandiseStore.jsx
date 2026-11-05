import React, { useState, useEffect } from 'react';

export default function MerchandiseStore() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [checkoutLoading, setCheckoutLoading] = useState(null);

  useEffect(() => {
    fetch('/api/store/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setProducts(data);
          const defaults = {};
          data.forEach(p => {
            if (p.sizes && p.sizes.length > 0) {
              defaults[p.id] = p.sizes[0];
            } else {
              defaults[p.id] = 'ONE';
            }
          });
          setSelectedSizes(defaults);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load merchandise catalog:', err);
        setLoading(false);
      });
  }, []);

  const handleSizeChange = (productId, size) => {
    setSelectedSizes(prev => ({ ...prev, [productId]: size }));
  };

  const handleBuyNow = async (product) => {
    const size = selectedSizes[product.id] || (product.sizes && product.sizes[0]) || 'ONE';
    setCheckoutLoading(product.id);
    try {
      const res = await fetch('/api/store/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [{ productId: product.id, size, quantity: 1 }]
        })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Could not initiate checkout.');
      }
    } catch (err) {
      console.error('Checkout error:', err);
      alert('Checkout error occurred. Please try again.');
    } finally {
      setCheckoutLoading(null);
    }
  };

  if (loading) {
    return <div style={{ color: '#38bdf8', textAlign: 'center', padding: '40px' }}>Loading Merchandise Catalog...</div>;
  }

  return (
    <div style={{ background: 'rgba(15, 23, 42, 0.9)', padding: '28px', borderRadius: '14px', border: '1px solid rgba(56, 189, 248, 0.3)' }}>
      <h2 style={{ color: '#38bdf8', margin: '0 0 8px 0', fontSize: '1.5rem' }}>🛍️ Sovereign Merchandise & Apparel</h2>
      <p style={{ color: '#94a3b8', marginBottom: '24px', fontSize: '14px' }}>
        Official Printful automated fulfillment catalog. Apparel locked to black across all sizes, premium drinkware, accessories, and home goods.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px' }}>
        {products.map(product => (
          <div key={product.id} style={{ background: 'rgba(30, 41, 59, 0.6)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ width: '100%', height: '180px', background: '#0f172a', borderRadius: '8px', overflow: 'hidden', marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <img src={product.image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.target.src = 'https://files.cdn.printful.com/files/81d/81d53af0d24b2b74301c54afcf68f9bf_preview.png'; }} />
              </div>
              <h4 style={{ color: '#f8fafc', margin: '0 0 8px 0', fontSize: '1.1rem' }}>{product.name}</h4>
              <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 14px 0', minHeight: '38px' }}>{product.blurb}</p>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ color: '#fbbf24', fontWeight: 'bold', fontSize: '1.1rem' }}>${(product.priceCents / 100).toFixed(2)} USD</span>
                
                {product.sizes && product.sizes.length > 0 && (
                  <select 
                    value={selectedSizes[product.id] || product.sizes[0]} 
                    onChange={(e) => handleSizeChange(product.id, e.target.value)}
                    style={{ background: '#0f172a', color: '#38bdf8', border: '1px solid #38bdf8', padding: '6px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                  >
                    {product.sizes.map(size => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                )}
              </div>

              <button 
                onClick={() => handleBuyNow(product)} 
                disabled={checkoutLoading === product.id}
                style={{ width: '100%', background: 'linear-gradient(135deg, #0284c7, #0369a1)', color: '#fff', border: 'none', padding: '10px', fontWeight: 'bold', borderRadius: '8px', cursor: 'pointer', transition: 'opacity 0.2s' }}
              >
                {checkoutLoading === product.id ? 'Starting Checkout...' : '🛒 Buy Now (Stripe)'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
