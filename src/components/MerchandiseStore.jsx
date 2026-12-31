import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { getMerchItem, buildProductJsonLd } from '../utils/merchHelper';

const ENV_API =
  import.meta.env.VITE_PAYPAL_API_BASE ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://web3-social-connect.onrender.com';

const isLocalHost = () =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API = isLocalHost() ? '' : ENV_API;
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || '';

const ALLOWED_COUNTRIES = [
  'US', 'CA', 'MX', 'CR', 'PA', 'PR',
  'GB', 'FR', 'DE', 'IT', 'ES', 'NL', 'BE', 'AT', 'CH', 'SE', 'NO', 'DK', 'FI',
  'PL', 'CZ', 'IE', 'PT', 'GR', 'RO', 'SK', 'HU', 'LV', 'LT', 'EE', 'LU', 'HR',
  'BG', 'SI',
  'AU', 'NZ', 'JP', 'KR', 'IN', 'SG', 'MY', 'ID', 'PH', 'TH', 'VN', 'HK', 'TW',
  'BR', 'AR', 'CL', 'CO', 'PE', 'EC', 'PY', 'UY',
  'AE', 'SA', 'IL', 'ZA', 'EG', 'KW', 'QA', 'BH', 'JO', 'NG', 'KE', 'OM'
];

const COUNTRY_NAMES = {
  US: 'United States ($5.00)',
  CA: 'Canada ($8.50)',
  MX: 'Mexico ($12.99)',
  GB: 'United Kingdom ($12.99)',
  FR: 'France ($12.99)',
  DE: 'Germany ($12.99)',
  ES: 'Spain ($12.99)',
  IT: 'Italy ($12.99)',
  AE: 'United Arab Emirates ($12.99)',
  SA: 'Saudi Arabia ($12.99)',
  AU: 'Australia ($12.99)',
  JP: 'Japan ($12.99)'
};

function getShippingUsd(countryCode) {
  const code = String(countryCode || 'US').trim().toUpperCase();
  if (code === 'US' || code === 'USA') return 5.00;
  if (code === 'CA' || code === 'CAN') return 8.50;
  return 12.99;
}

async function call(path, opts) {
  const r = await fetch(API + path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}

const optionLabel = (p, v) => {
  const rest = v.name.startsWith(p.name)
    ? v.name.slice(p.name.length).replace(/^\s*\/\s*/, '')
    : v.name;
  return rest || 'Standard';
};

const validateShipping = (details) => {
  if (!details) return 'Shipping details are missing.';
  const name = String(details.name || '').trim();
  const address1 = String(details.address1 || '').trim();
  const city = String(details.city || '').trim();
  const country = String(details.country || '').trim().toUpperCase();
  const zip = String(details.zip || '').trim();

  if (!name || !address1 || !city || !country || !zip) {
    return 'Please complete Name, Street Address, City, Postal/ZIP Code, and Country before checking out.';
  }
  if (!/^[A-Z]{2}$/.test(country) || !ALLOWED_COUNTRIES.includes(country)) {
    return `Shipping to country code "${country}" is not currently supported.`;
  }
  return '';
};

const toAbsoluteUrl = (path) => {
  if (!path) return '';
  if (/^https?:\/\//i.test(path)) return path;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`;
  }
  return `https://silverbackwarlords.github.io${path.startsWith('/') ? '' : '/'}${path}`;
};

const getWebpBase = (imagePath) => {
  if (!imagePath) return '';
  const match = imagePath.match(/^(\/merch\/[^?#]+?)\.(webp|png)$/i);
  return match ? match[1] : '';
};

const loadGooglePaySdk = () => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.google?.payments?.api) return Promise.resolve(window.google.payments.api);

  const existing = document.querySelector(
    'script[data-gpay-sdk="true"], script[src="https://pay.google.com/gp/p/js/pay.js"]'
  );
  if (existing) {
    return new Promise((resolve) => {
      if (window.google?.payments?.api) return resolve(window.google.payments.api);
      existing.addEventListener('load', () => resolve(window.google?.payments?.api || null), { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://pay.google.com/gp/p/js/pay.js';
    script.async = true;
    script.dataset.gpaySdk = 'true';
    script.onload = () => resolve(window.google?.payments?.api || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
};

const loadPayPalSdk = (clientId) => {
  if (!clientId || typeof window === 'undefined') return Promise.resolve(null);
  if (window.paypal?.Buttons) return Promise.resolve(window.paypal);

  const existing = document.querySelector('script[data-paypal-sdk="true"]');
  if (existing) {
    return new Promise((resolve) => {
      if (window.paypal?.Buttons) return resolve(window.paypal);
      existing.addEventListener('load', () => resolve(window.paypal || null), { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
    script.async = true;
    script.dataset.paypalSdk = 'true';
    script.onload = () => resolve(window.paypal || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
};

const isMiniAppEnvironment = () => {
  if (typeof window === 'undefined') return false;
  try {
    const inIframe = window.self !== window.top;
    const ua = String(navigator?.userAgent || '').toLowerCase();
    const hasMiniAppHint =
      inIframe ||
      Boolean(window.farcaster || window.__FARCASTER_MINIAPP__ || window.sdk?.actions) ||
      /farcaster|warpcast|miniapp/i.test(ua);
    return hasMiniAppHint;
  } catch {
    return true;
  }
};

const S = {
  container: { width: '100%', maxWidth: '1200px', margin: '0 auto', padding: '0 12px' },
  shippingBanner: {
    margin: '0 0 16px',
    padding: '10px 14px',
    borderRadius: '10px',
    background: '#0b192c',
    border: '1px solid #0284c7',
    color: '#e0f2fe',
    fontSize: '13px',
    lineHeight: '1.45'
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: '16px',
    paddingBottom: '40px'
  },
  card: {
    background: '#0b1220',
    border: '1px solid #1e293b',
    borderRadius: '12px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box'
  },
  img: {
    width: '100%',
    aspectRatio: '1 / 1',
    objectFit: 'contain',
    background: '#ffffff',
    display: 'block'
  },
  body: { padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 },
  statusBadge: {
    alignSelf: 'flex-start',
    padding: '2px 8px',
    borderRadius: '999px',
    background: 'rgba(14, 165, 233, 0.14)',
    border: '1px solid rgba(56, 189, 248, 0.35)',
    color: '#7dd3fc',
    fontSize: '11px',
    fontWeight: 600,
    letterSpacing: '0.02em'
  },
  name: { margin: 0, fontSize: '14px', fontWeight: 600, color: '#f8fafc', lineHeight: '1.3' },
  price: { color: '#38bdf8', fontSize: '16px', fontWeight: 700 },
  shippingMeta: { fontSize: '12px', color: '#94a3b8' },
  select: {
    width: '100%',
    padding: '8px',
    borderRadius: '8px',
    background: '#0f172a',
    color: '#f8fafc',
    border: '1px solid #334155',
    fontSize: '13px'
  },
  payStack: {
    marginTop: 'auto',
    paddingTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  gpayWrap: {
    width: '100%',
    minHeight: '44px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center'
  },
  paypalWrap: {
    width: '100%',
    minHeight: '38px'
  },
  browserFallbackBtn: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #38bdf8',
    background: '#0b192c',
    color: '#e0f2fe',
    fontWeight: 600,
    fontSize: '12px',
    textAlign: 'center',
    textDecoration: 'none',
    display: 'block',
    boxSizing: 'border-box'
  },
  paypalFallbackBtn: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #0070ba',
    background: '#0070ba',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer'
  },
  shippingBox: {
    background: '#0f172a',
    border: '1px solid #334155',
    borderRadius: '10px',
    padding: '16px',
    marginBottom: '20px',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '10px'
  },
  shippingTitle: {
    gridColumn: '1 / -1',
    margin: 0,
    fontSize: '13px',
    fontWeight: 700,
    color: '#e2e8f0'
  },
  input: {
    width: '100%',
    padding: '8px 10px',
    borderRadius: '8px',
    background: '#06080d',
    color: '#f8fafc',
    border: '1px solid #334155',
    fontSize: '13px',
    boxSizing: 'border-box'
  },
  err: {
    padding: '10px 14px',
    borderRadius: '10px',
    background: '#3b0d0d',
    border: '1px solid #dc2626',
    color: '#fecaca',
    marginBottom: '16px'
  },
  successBox: {
    padding: '24px',
    borderRadius: '14px',
    background: '#052e16',
    border: '1px solid #166534',
    color: '#bbf7d0',
    textAlign: 'center',
    marginBottom: '24px'
  }
};

function ProductCard({ p, index, shippingUsd, shippingDetails, paymentSdkReady, onOrderSuccess, onOrderError }) {
  const variants =
    Array.isArray(p.variants) && p.variants.length > 0
      ? p.variants
      : [{ id: p.id, name: p.name, price: '0.00' }];

  const [vid, setVid] = useState(String(variants[0].id));
  const [processing, setProcessing] = useState(false);
  const isMiniApp = isMiniAppEnvironment();
  const busyRef = useRef(false);
  const shippingRef = useRef(shippingDetails);
  const priceRef = useRef(null);
  const gpayContainerRef = useRef(null);
  const paypalContainerRef = useRef(null);

  useEffect(() => {
    shippingRef.current = shippingDetails;
  }, [shippingDetails]);

  useEffect(() => {
    if (!variants.some((x) => String(x.id) === vid)) {
      setVid(String(variants[0].id));
    }
  }, [variants, vid]);

  const v = variants.find((x) => String(x.id) === vid) || variants[0];
  const primaryImage = p.image || '';
  const webpBase = getWebpBase(primaryImage);
  const cleanBase = webpBase ? webpBase.replace(/-400w$/, '') : '';
    const webp800 = cleanBase ? `${cleanBase}.webp` : '';
    const webp400 = cleanBase ? `${cleanBase}-400w.webp` : '';

  const [imgSrc, setImgSrc] = useState(webp400 || webp800 || primaryImage);
  const [useSrcSet, setUseSrcSet] = useState(Boolean(webp400 && webp800));

  useEffect(() => {
    setImgSrc(webp400 || webp800 || primaryImage);
    setUseSrcSet(Boolean(webp400 && webp800));
  }, [webp400, webp800, primaryImage]);

  const handleImgError = useCallback(() => {
    setUseSrcSet(false);
    if (imgSrc === webp400 && webp800) {
      setImgSrc(webp800);
    } else if (primaryImage && imgSrc !== primaryImage) {
      setImgSrc(primaryImage);
    }
  }, [imgSrc, webp400, webp800, primaryImage]);

  const activeShipping = Number(shippingUsd || 0);
  const totalAmount = (Number(v.price || 0) + activeShipping).toFixed(2);

  priceRef.current = {
    variantId: v.id,
    variantPrice: v.price,
    totalAmount,
    productName: p.name
  };

  const runWithLock = useCallback(async (fn) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setProcessing(true);
    try {
      return await fn();
    } finally {
      busyRef.current = false;
      setProcessing(false);
    }
  }, []);

  // Google Pay (Production)
  useEffect(() => {
    let active = true;
    if (isMiniApp || !paymentSdkReady || !gpayContainerRef.current) return;

    const renderGPayButton = (paymentsApi) => {
      if (!active || !paymentsApi || !gpayContainerRef.current) return;

      try {
        const paymentsClient = new paymentsApi.PaymentsClient({
          environment: 'TEST'
        });

        const allowedPaymentMethods = [
          {
            type: 'CARD',
            parameters: {
              allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
              allowedCardNetworks: ['AMEX', 'DISCOVER', 'MASTERCARD', 'VISA'],
              billingAddressRequired: true,
              billingAddressParameters: { format: 'FULL' }
            },
            tokenizationSpecification: {
              type: 'PAYMENT_GATEWAY',
              parameters: {
                gateway: 'example',
                gatewayMerchantId: 'exampleGatewayMerchantId'
              }
            }
          }
        ];

        paymentsClient
          .isReadyToPay({
            apiVersion: 2,
            apiVersionMinor: 0,
            allowedPaymentMethods
          })
          .then((response) => {
            if (response.result && active && gpayContainerRef.current) {
              gpayContainerRef.current.innerHTML = '';

              const button = paymentsClient.createButton({
                buttonColor: 'white',
                buttonType: 'buy',
                buttonRadius: 4,
                buttonBorderType: 'default_border',
                buttonSizeMode: 'fill',
                onClick: () => {
                  if (busyRef.current) return;
                  onOrderError('');

                  const currentShipping = shippingRef.current;
                  const currentItem = priceRef.current;
                  const selectedCountry =
                    currentShipping?.country && ALLOWED_COUNTRIES.includes(currentShipping.country)
                      ? currentShipping.country
                      : 'US';

                  if (typeof window.gtag === 'function') {
                    window.gtag('event', 'add_to_cart', {
                      currency: 'USD',
                      value: currentItem.totalAmount,
                      items: [
                        {
                          item_id: String(currentItem.variantId),
                          item_name: currentItem.productName,
                          price: currentItem.variantPrice,
                          quantity: 1
                        }
                      ]
                    });
                    window.gtag('event', 'begin_checkout', {
                      currency: 'USD',
                      value: currentItem.totalAmount,
                      items: [
                        {
                          item_id: String(currentItem.variantId),
                          item_name: currentItem.productName,
                          price: currentItem.variantPrice,
                          quantity: 1
                        }
                      ]
                    });
                  }

                  paymentsClient
                    .loadPaymentData({
                      apiVersion: 2,
                      apiVersionMinor: 0,
                      allowedPaymentMethods,
                      transactionInfo: {
                        totalPriceStatus: 'FINAL',
                        totalPrice: currentItem.totalAmount,
                        currencyCode: 'USD',
                        countryCode: selectedCountry,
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
                        allowedCountryCodes: ALLOWED_COUNTRIES
                      }
                    })
                    .then(async (paymentData) => {
                      if (!paymentData?.paymentMethodData?.tokenizationData?.token) {
                        onOrderError('Missing payment authorization token from Google Pay.');
                        return;
                      }

                      await runWithLock(async () => {
                        try {
                          const result = await call('/api/merch/paypal-gpay-checkout', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              productKey: String(currentItem.variantId),
                              variantId: currentItem.variantId,
                              productName: currentItem.productName,
                              amount: currentItem.totalAmount,
                              countryCode: selectedCountry,
                              shippingDetails: {
                                ...currentShipping,
                                country: selectedCountry
                              },
                              paymentData
                            })
                          });

                          const orderId = result.orderId || 'RCS-' + Date.now();

                          if (typeof window.gtag === 'function') {
                            window.gtag('event', 'purchase', {
                              transaction_id: orderId,
                              value: currentItem.totalAmount,
                              currency: 'USD',
                              items: [
                                {
                                  item_id: String(currentItem.variantId),
                                  item_name: currentItem.productName,
                                  price: currentItem.variantPrice,
                                  quantity: 1
                                }
                              ]
                            });
                          }

                          onOrderSuccess({
                            productName: currentItem.productName,
                            price: currentItem.totalAmount,
                            orderId
                          });
                        } catch (apiErr) {
                          onOrderError(apiErr.message || 'Payment authorization failed.');
                        }
                      });
                    })
                    .catch((err) => {
                      if (err.statusCode !== 'CANCELED') {
                        console.error('GPay Error:', err);
                        onOrderError('Google Pay checkout could not be completed.');
                      }
                    });
                }
              });

              gpayContainerRef.current.appendChild(button);
            }
          })
          .catch((err) => console.error('Google Pay Readiness Error:', err));
      } catch (e) {
        console.error('GPay Init Exception:', e);
      }
    };

    loadGooglePaySdk().then((paymentsApi) => {
      if (active && paymentsApi) {
        renderGPayButton(paymentsApi);
      }
    });

    return () => {
      active = false;
    };
  }, [paymentSdkReady, onOrderSuccess, onOrderError, runWithLock]);

  // Dedicated Standalone PayPal SDK Button
  useEffect(() => {
    let active = true;
    if (!paymentSdkReady || !PAYPAL_CLIENT_ID || !paypalContainerRef.current) return;

    loadPayPalSdk(PAYPAL_CLIENT_ID).then((paypal) => {
      if (!active || !paypal?.Buttons || !paypalContainerRef.current) return;
      paypalContainerRef.current.innerHTML = '';

      paypal
        .Buttons({
          style: {
            layout: 'horizontal',
            color: 'blue',
            shape: 'rect',
            label: 'paypal',
            height: 38
          },
          onClick: (_data, actions) => {
            onOrderError('');
            if (busyRef.current) return actions.reject();
            const shippingErr = validateShipping(shippingRef.current);
            if (shippingErr) {
              onOrderError(shippingErr);
              return actions.reject();
            }
            return actions.resolve();
          },
          createOrder: async () => {
            const shippingErr = validateShipping(shippingRef.current);
            if (shippingErr) {
              onOrderError(shippingErr);
              throw new Error(shippingErr);
            }

            const currentItem = priceRef.current;
            const countryCode = String(shippingRef.current.country || 'US').trim().toUpperCase();
            const created = await call('/api/create-paypal-order', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                productKey: String(currentItem.variantId),
                countryCode,
                shippingDetails: shippingRef.current
              })
            });

            if (!created?.id) {
              throw new Error('PayPal order ID was not returned by the server.');
            }
            return created.id;
          },
          onApprove: async (data) => {
            const shippingErr = validateShipping(shippingRef.current);
            if (shippingErr) {
              onOrderError(shippingErr);
              return;
            }

            const currentItem = priceRef.current;
            await runWithLock(async () => {
              try {
                const captured = await call('/api/capture-paypal-order', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    orderID: data.orderID,
                    shippingDetails: shippingRef.current
                  })
                });

                const orderId = captured.orderId || captured.id || data.orderID;

                if (typeof window.gtag === 'function') {
                  window.gtag('event', 'purchase', {
                    transaction_id: orderId,
                    value: currentItem.totalAmount,
                    currency: 'USD',
                    items: [
                      {
                        item_id: String(currentItem.variantId),
                        item_name: currentItem.productName,
                        price: currentItem.variantPrice,
                        quantity: 1
                      }
                    ]
                  });
                }

                onOrderSuccess({
                  productName: currentItem.productName,
                  price: currentItem.totalAmount,
                  orderId
                });
              } catch (err) {
                onOrderError(err.message || 'PayPal capture failed.');
              }
            });
          },
          onCancel: () => {
            onOrderError('PayPal checkout was canceled before payment authorization.');
          },
          onError: (err) => {
            console.error('PayPal Button Error:', err);
            onOrderError('PayPal checkout encountered an error.');
          }
        })
        .render(paypalContainerRef.current)
        .catch((err) => {
          console.error('PayPal Render Error:', err);
        });
    });

    return () => {
      active = false;
    };
  }, [paymentSdkReady, onOrderSuccess, onOrderError, runWithLock]);

  const handleDirectPayPalFallback = async () => {
    const shippingErr = validateShipping(shippingRef.current);
    if (shippingErr) {
      onOrderError(shippingErr);
      return;
    }

    const currentItem = priceRef.current;
    await runWithLock(async () => {
      try {
        onOrderError('');
        const countryCode = String(shippingRef.current.country || 'US').trim().toUpperCase();
        const created = await call('/api/create-paypal-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productKey: String(currentItem.variantId),
            countryCode,
            shippingDetails: shippingRef.current
          })
        });
        if (created?.url) {
          window.open(created.url, '_blank', 'noopener,noreferrer');
        }
      } catch (err) {
        onOrderError(err.message || 'Failed to start PayPal checkout.');
      }
    });
  };

  const isAboveFold = index < 2;

  return (
    <article style={S.card}>
      <img
        src={imgSrc}
        srcSet={useSrcSet ? `${webp400} 400w, ${webp800} 800w` : undefined}
        sizes={useSrcSet ? '(max-width: 640px) 50vw, 240px' : undefined}
        alt={p.name}
        width={400}
        height={400}
        loading={isAboveFold ? 'eager' : 'lazy'}
        decoding={isAboveFold ? 'sync' : 'async'}
        fetchPriority={index === 0 ? 'high' : 'auto'}
        onError={handleImgError}
        style={S.img}
      />
      <div style={S.body}>
        <span style={S.statusBadge}>Ready to Ship</span>
        <h3 style={S.name}>{p.name}</h3>
        <div style={S.price}>${v.price} USD</div>
        <div style={S.shippingMeta}>
          Shipping ({shippingDetails.country}): ${activeShipping.toFixed(2)} • Total: ${totalAmount}
        </div>
        {variants.length > 1 && (
          <select
            id={`variant-select-${p.id}`}
            name={`variant-${p.id}`}
            style={S.select}
            value={vid}
            disabled={processing}
            onChange={(e) => setVid(e.target.value)}
            aria-label={`Options for ${p.name}`}
          >
            {variants.map((x) => (
              <option key={x.id} value={String(x.id)}>
                {optionLabel(p, x)} - ${x.price}
              </option>
            ))}
          </select>
        )}

        {getMerchItem(p)?.description && (
          <p style={{ fontSize: '12px', lineHeight: 1.45, color: '#cbd5e1', margin: '6px 0 8px' }}>
            {getMerchItem(p).description}
          </p>
        )}

        <div style={S.payStack}>
          {isMiniApp ? (
            <a
              href="https://silverbackwarlords.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              style={S.browserFallbackBtn}
            >
              Google Pay: Open in Browser
            </a>
          ) : (
            <div ref={gpayContainerRef} style={S.gpayWrap} />
          )}
          <div ref={paypalContainerRef} style={S.paypalWrap}>
            {!PAYPAL_CLIENT_ID && (
              <button
                type="button"
                onClick={handleDirectPayPalFallback}
                disabled={processing}
                style={S.paypalFallbackBtn}
              >
                Pay with PayPal
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export default function MerchandiseStore() {
  const [data, setData] = useState(null);
  const [paymentSdkReady, setPaymentSdkReady] = useState(false);

  const ensurePaymentSdkLoaded = useCallback(() => {
    setPaymentSdkReady(true);
    if (!isMiniAppEnvironment()) {
      loadGooglePaySdk();
    }
    if (PAYPAL_CLIENT_ID) {
      loadPayPalSdk(PAYPAL_CLIENT_ID);
    }
  }, []);

  useEffect(() => {
    const primaryProduct = Array.isArray(data?.products) && data.products.length > 0 ? data.products[0] : null;
    const jsonLd = buildProductJsonLd(primaryProduct);
    if (!jsonLd) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-merch-jsonld', String(jsonLd.sku || 'primary'));
    script.text = JSON.stringify(jsonLd);
    document.head.appendChild(script);
    return () => { script.remove(); };
  }, [data]);

  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [shippingDetails, setShippingDetails] = useState({
    name: '',
    address1: '',
    city: '',
    state: '',
    zip: '',
    country: 'US'
  });

  const storeRef = useRef(null);
  const [shouldLoadMerch, setShouldLoadMerch] = useState(() =>
    typeof window !== 'undefined' && /merch|store/i.test(window.location.hash + window.location.pathname)
  );

  useEffect(() => {
    if (shouldLoadMerch) return;
    const el = storeRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoadMerch(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShouldLoadMerch(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoadMerch]);
  useEffect(() => {
    if (!shouldLoadMerch) return;
    let active = true;
    let liveLoaded = false;

    fetch('/merch-snapshot.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((snapshot) => {
        if (active && !liveLoaded && Array.isArray(snapshot?.products) && snapshot.products.length > 0) {
          setData(snapshot);
        }
      })
      .catch(() => {});

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    fetch(API + '/api/merch/products', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((live) => {
        if (active && Array.isArray(live?.products) && live.products.length > 0) {
          liveLoaded = true;
          setData(live);
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeout));

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [shouldLoadMerch]);

  const updateShippingField = useCallback((field, value) => {
    setShippingDetails((prev) => ({ ...prev, [field]: value }));
  }, []);

  const selectedShippingUsd = getShippingUsd(shippingDetails.country);

  const productSchemaJson = useMemo(() => {
    if (!Array.isArray(data?.products) || data.products.length === 0) return null;

    const itemListElement = data.products.map((p, idx) => {
      const firstVariant = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
      const webpBase = getWebpBase(p.image);
      const imgPath = webpBase ? `${webpBase}.webp` : p.image;
      return {
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: p.name,
          sku: String(firstVariant?.id || p.id),
          image: toAbsoluteUrl(imgPath),
          brand: {
            '@type': 'Brand',
            name: 'RCS Sovereign'
          },
          offers: {
            '@type': 'Offer',
            url: 'https://silverbackwarlords.github.io/',
            priceCurrency: 'USD',
            price: String(firstVariant?.price ?? '0.00'),
            availability: 'https://schema.org/InStock',
            seller: {
              '@type': 'Organization',
              name: 'RCS Distribution and Retail, LLC'
            }
          }
        }
      };
    });

    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Sovereign Merchandise',
      itemListElement
    });
  }, [data]);

  const products = useMemo(() => (Array.isArray(data?.products) ? data.products : []), [data]);

  return (
    <div
        ref={storeRef}
        style={S.container}
      onPointerDown={ensurePaymentSdkLoaded}
      onKeyDown={ensurePaymentSdkLoaded}
      onFocusCapture={ensurePaymentSdkLoaded}
    >
      {productSchemaJson && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: productSchemaJson }}
        />
      )}

      <section>
        <h2 style={{ margin: '0 0 6px', color: '#f8fafc', fontSize: '22px' }}>Sovereign Merchandise</h2>
        <div style={S.shippingBanner} role="note">
          <strong>Regional Shipping Rates:</strong> <strong>$5.00</strong> for local US orders •{' '}
          <strong>$8.50</strong> for Canada • <strong>$12.99</strong> for other international destinations.
          {' '}Current selected shipping ({shippingDetails.country}):{' '}
          <strong>${selectedShippingUsd.toFixed(2)} USD</strong>.
        </div>

        <div style={S.shippingBox} aria-label="Shipping Details">
          <p style={S.shippingTitle}>Shipping & Region Details (Required for Fulfillment)</p>
          <input
            type="text"
            placeholder="Full Name"
            value={shippingDetails.name}
            onChange={(e) => updateShippingField('name', e.target.value)}
            style={S.input}
            autoComplete="name"
          />
          <input
            type="text"
            placeholder="Street Address"
            value={shippingDetails.address1}
            onChange={(e) => updateShippingField('address1', e.target.value)}
            style={S.input}
            autoComplete="address-line1"
          />
          <input
            type="text"
            placeholder="City"
            value={shippingDetails.city}
            onChange={(e) => updateShippingField('city', e.target.value)}
            style={S.input}
            autoComplete="address-level2"
          />
          <input
            type="text"
            placeholder="State / Province / Region"
            value={shippingDetails.state}
            onChange={(e) => updateShippingField('state', e.target.value)}
            style={S.input}
            autoComplete="address-level1"
          />
          <input
            type="text"
            placeholder="Postal / ZIP Code"
            value={shippingDetails.zip}
            onChange={(e) => updateShippingField('zip', e.target.value)}
            style={S.input}
            autoComplete="postal-code"
          />
          <select
            aria-label="Shipping Country"
            value={shippingDetails.country}
            onChange={(e) => updateShippingField('country', e.target.value)}
            style={S.input}
          >
            {ALLOWED_COUNTRIES.map((code) => (
              <option key={code} value={code}>
                {COUNTRY_NAMES[code] || `${code} ($12.99)`}
              </option>
            ))}
          </select>
        </div>

        {completedOrder && (
          <div style={S.successBox}>
            <h3 style={{ margin: '0 0 8px', fontSize: 20 }}>Order Confirmed!</h3>
            <p style={{ margin: '0 0 4px' }}>
              Thank you for your purchase from RCS Distribution and Retail, LLC.
            </p>
            <p style={{ margin: '0 0 12px', fontSize: 13, color: '#86efac' }}>
              Order Number: <strong>{completedOrder.orderId}</strong>
            </p>
            <p style={{ margin: '0 0 16px' }}>
              Item: {completedOrder.productName} (${completedOrder.price} USD)
            </p>
            <button
              type="button"
              onClick={() => setCompletedOrder(null)}
              style={{
                padding: '8px 16px',
                background: '#166534',
                color: '#fff',
                border: 0,
                borderRadius: 8,
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Back to Store
            </button>
          </div>
        )}

        {error && <div style={S.err} role="alert">{error}</div>}
        {products.length === 0 && <p style={{ color: '#94a3b8' }}>Loading products...</p>}
        {products.length > 0 && (
          <div style={S.grid}>
            {products.map((p, index) => (
              <ProductCard
                key={p.id}
                p={p}
                index={index}
                shippingUsd={selectedShippingUsd}
                shippingDetails={shippingDetails}
                paymentSdkReady={paymentSdkReady}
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
