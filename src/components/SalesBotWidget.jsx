import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { getMerchItem, buildAssistantItemContext } from '../utils/merchHelper';

const ENV_API =
  import.meta.env.VITE_PAYPAL_API_BASE ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://web3-social-connect.onrender.com';

const isLocalHost = () =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const API_BASE = isLocalHost() ? '' : ENV_API;
const STORE_URL = 'https://web3-social-connect.web.app';
const REMINDERS_STORAGE_KEY = 'rcs_buyer_reminders_v1';
const VIEWED_STORAGE_KEY = 'rcs_buyer_viewed_v1';

function loadViewedItems() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VIEWED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistViewedItems(items) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {}
}

const FALLBACK_PRODUCTS = [
  {
    id: 'stainless-steel-tumbler',
    name: 'Stainless steel tumbler',
    image: '/merch/stainless-steel-tumbler-400w.webp',
    variants: [{ id: 5619140698, name: 'Stainless steel tumbler', price: '28.34' }]
  },
  {
    id: 'black-glossy-mug',
    name: 'Black Glossy Mug',
    image: '/merch/black-glossy-mug-400w.webp',
    variants: [{ id: 5619140696, name: 'Black Glossy Mug / 15 oz', price: '11.87' }]
  },
  {
    id: 'tapered-stainless-steel-tumbler',
    name: 'Tapered stainless steel tumbler',
    image: '/merch/tapered-stainless-steel-tumbler-400w.webp',
    variants: [{ id: 5619140694, name: 'Tapered stainless steel tumbler', price: '32.46' }]
  },
  {
    id: 'unisex-garment-dyed-vintage-hoodie',
    name: 'Unisex garment-dyed vintage hoodie',
    image: '/merch/unisex-garment-dyed-vintage-hoodie-400w.webp',
    variants: [
      { id: 5619140682, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / S', price: '62.40' },
      { id: 5619140683, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / M', price: '62.40' },
      { id: 5619140684, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / L', price: '62.40' },
      { id: 5619140685, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / XL', price: '62.40' },
      { id: 5619140686, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / 2XL', price: '65.00' },
      { id: 5619140687, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Black Rock / 3XL', price: '67.60' },
      { id: 5619140688, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / S', price: '62.40' },
      { id: 5619140689, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / M', price: '62.40' },
      { id: 5619140690, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / L', price: '62.40' },
      { id: 5619140691, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / XL', price: '62.40' },
      { id: 5619140692, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / 2XL', price: '65.00' },
      { id: 5619140693, name: 'Unisex garment-dyed vintage hoodie / G. Dyed Blush / 3XL', price: '67.60' }
    ]
  },
  {
    id: 'dad-hat',
    name: 'Dad hat',
    image: '/merch/dad-hat-400w.webp',
    variants: [{ id: 5619140681, name: 'Dad hat', price: '19.42' }]
  },
  {
    id: 'laptop-sleeve',
    name: 'Laptop Sleeve',
    image: '/merch/laptop-sleeve-400w.webp',
    variants: [
      { id: 5619140679, name: 'Laptop Sleeve / 13″', price: '28.05' },
      { id: 5619140680, name: 'Laptop Sleeve / 15″', price: '30.76' }
    ]
  },
  {
    id: 'white-glossy-mug',
    name: 'White glossy mug',
    image: '/merch/white-glossy-mug-400w.webp',
    variants: [
      { id: 5619140668, name: 'White glossy mug / 11 oz', price: '7.89' },
      { id: 5619140669, name: 'White glossy mug / 15 oz', price: '10.54' },
      { id: 5619140670, name: 'White glossy mug / 20 oz', price: '12.60' }
    ]
  },
  {
    id: 'unisex-classic-tee',
    name: 'Unisex classic tee',
    image: '/merch/unisex-classic-tee-400w.webp',
    variants: [
      { id: 5619140660, name: 'Unisex classic tee / S', price: '12.27' },
      { id: 5619140661, name: 'Unisex classic tee / M', price: '12.27' },
      { id: 5619140662, name: 'Unisex classic tee / L', price: '12.27' },
      { id: 5619140663, name: 'Unisex classic tee / XL', price: '12.27' },
      { id: 5619140664, name: 'Unisex classic tee / 2XL', price: '14.87' },
      { id: 5619140665, name: 'Unisex classic tee / 3XL', price: '17.47' },
      { id: 5619140666, name: 'Unisex classic tee / 4XL', price: '20.07' },
      { id: 5619140667, name: 'Unisex classic tee / 5XL', price: '22.67' }
    ]
  },
  {
    id: 'copper-vacuum-insulated-bottle',
    name: 'Copper Vacuum Insulated Bottle',
    image: '/merch/copper-vacuum-insulated-bottle-400w.webp',
    variants: [{ id: 5619140654, name: 'Copper Vacuum Insulated Bottle', price: '33.97' }]
  },
  {
    id: 'scented-soy-candle',
    name: 'Scented soy candle',
    image: '/merch/scented-soy-candle-400w.webp',
    variants: [{ id: 5619140616, name: 'Scented soy candle', price: '14.95' }]
  }
];

function getShippingUsd(countryCode) {
  const code = String(countryCode || 'US').trim().toUpperCase();
  if (code === 'US' || code === 'USA') return 5.0;
  if (code === 'CA' || code === 'CAN') return 8.5;
  return 12.99;
}

function getRegionSummary(countryCode) {
  const code = String(countryCode || 'US').trim().toUpperCase();
  if (code === 'US' || code === 'USA') return { code: 'US', label: 'US', rate: '$5.00' };
  if (code === 'CA' || code === 'CAN') return { code: 'CA', label: 'CA', rate: '$8.50' };
  return { code: 'GB', label: 'Intl', rate: '$12.99' };
}

function getThumbUrl(product) {
  const slug = String(product?.id || '').replace(/[^a-z0-9-]/gi, '');
  if (slug) return `/merch/${slug}-400w.webp`;
  if (typeof product?.image === 'string' && product.image.trim()) {
    return product.image;
  }
  return '/merch/white-glossy-mug-400w.webp';
}

function getOptionText(product, variant) {
  if (!product?.name || !variant?.name) return variant?.name || 'Standard';
  if (variant.name.startsWith(product.name)) {
    return variant.name.slice(product.name.length).replace(/^\s*\/\s*/, '') || 'Standard';
  }
  return variant.name;
}

function loadSavedReminders() {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((x) => x && typeof x === 'object');
    if (parsed && typeof parsed === 'object' && parsed.productName) return [parsed];
    return [];
  } catch {
    return [];
  }
}

function persistReminders(list) {
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detectProductFromText(queryText, products) {
  const q = String(queryText || '').toLowerCase();
  for (const p of products) {
    if (p.name && q.includes(p.name.toLowerCase())) return p;
    if (p.id && q.includes(p.id.replace(/-/g, ' '))) return p;
  }

  let bestProduct = null;
  let bestScore = 0;
  for (const p of products) {
    const tokens = String(p.name || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3);
    let score = 0;
    for (const w of tokens) {
      if (new RegExp(`\\b${escapeRegExp(w)}s?\\b`, 'i').test(q)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestProduct = p;
    }
  }
  return bestScore > 0 ? bestProduct : null;
}

function detectRegionFromText(queryText) {
  const q = String(queryText || '').toLowerCase();
  if (/\b(canada|ca)\b/.test(q)) return 'CA';
  if (/\b(international|uk|britain|europe|worldwide|global|intl)\b/.test(q)) return 'GB';
  if (/\b(united states|usa|us)\b/.test(q)) return 'US';
  return null;
}

function wantsPaymentLink(queryText) {
  return /\b(pay|paypal|google pay|checkout|buy|purchase|link|url|invoice|total)\b/i.test(
    String(queryText || '')
  );
}

export default function SalesBotWidget({
  fcContext = null,
  onNavigateTab = null,
  onEnableNotifications = null,
  onShareCast = null
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [products, setProducts] = useState(FALLBACK_PRODUCTS);
  const [selectedProductId, setSelectedProductId] = useState(FALLBACK_PRODUCTS[0].id);
  const [selectedVariantId, setSelectedVariantId] = useState(String(FALLBACK_PRODUCTS[0].variants[0].id));
  const [countryCode, setCountryCode] = useState('US');
  const [reminders, setReminders] = useState(() => loadSavedReminders());
  const [viewedHistory, setViewedHistory] = useState(() => loadViewedItems());
  const [telemetryState, setTelemetryState] = useState('READY');
  const [promptInput, setPromptInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState(() => {
    const saved = loadSavedReminders();
    const intro =
      saved.length > 0
        ? `Hi! I'm happy to help with prices, shipping, reminders (${saved.length} saved), or checkout links whenever you're ready.`
        : "Hi! I'm happy to help with product details, shipping, reminders, or clear checkout links whenever you need them.";
    return [{ id: 'init', role: 'bot', text: intro, link: null }];
  });

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    fetch('/merch-snapshot.json', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((snap) => {
        if (active && Array.isArray(snap?.products) && snap.products.length > 0) {
          setProducts(snap.products);
        }
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/merch/products`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((live) => {
        if (active && Array.isArray(live?.products) && live.products.length > 0) {
          setProducts(live.products);
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isOpen]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || FALLBACK_PRODUCTS[0],
    [products, selectedProductId]
  );

  const variants = useMemo(
    () =>
      Array.isArray(selectedProduct?.variants) && selectedProduct.variants.length > 0
        ? selectedProduct.variants
        : [{ id: selectedProduct?.id || 'default', name: selectedProduct?.name || 'Item', price: '0.00' }],
    [selectedProduct]
  );

  useEffect(() => {
    if (!variants.some((v) => String(v.id) === String(selectedVariantId))) {
      setSelectedVariantId(String(variants[0].id));
    }
  }, [variants, selectedVariantId]);

  const activeVariant = useMemo(
    () => variants.find((v) => String(v.id) === String(selectedVariantId)) || variants[0],
    [variants, selectedVariantId]
  );

useEffect(() => {
    if (!selectedProduct?.id) return;
    setViewedHistory((prev) => {
      const next = [
        {
          id: selectedProduct.id,
          name: selectedProduct.name,
          price: Number(activeVariant?.price || selectedProduct.variants?.[0]?.price || 0).toFixed(2),
          viewedAt: Date.now()
        },
        ...prev.filter((item) => item.id !== selectedProduct.id)
      ].slice(0, 12);
      persistViewedItems(next);
      return next;
    });
  }, [selectedProduct?.id, selectedProduct?.name, activeVariant?.price, selectedProduct?.variants]);

  const unitPrice = Number(activeVariant?.price || 0);
  const shippingUsd = getShippingUsd(countryCode);
  const estimatedTotal = (unitPrice + shippingUsd).toFixed(2);
  const regionInfo = getRegionSummary(countryCode);

  const appendMessage = useCallback((role, text, link = null) => {
    setMessages((prev) => [
      ...prev.slice(-13),
      { id: `${Date.now()}-${Math.random()}`, role, text, link }
    ]);
  }, []);

  const handleSaveReminder = useCallback(
    (productOverride = null, variantOverride = null, regionOverride = null) => {
      const prod = productOverride || selectedProduct;
      const vList =
        Array.isArray(prod?.variants) && prod.variants.length > 0 ? prod.variants : [activeVariant];
      const vari =
        variantOverride || (prod?.id === selectedProduct?.id ? activeVariant : vList[0]);
      const code = regionOverride || countryCode;
      const priceNum = Number(vari?.price || 0);
      const shipNum = getShippingUsd(code);
      const totalStr = (priceNum + shipNum).toFixed(2);

      const entry = {
        productId: prod.id,
        productName: prod.name,
        variantId: vari.id,
        variantLabel: getOptionText(prod, vari),
        unitPrice: priceNum.toFixed(2),
        countryCode: code,
        estimatedTotal: totalStr
      };

      setReminders((prev) => {
        const withoutDup = prev.filter((item) => String(item.variantId) !== String(entry.variantId));
        const next = [entry, ...withoutDup].slice(0, 10);
        persistReminders(next);
        return next;
      });

      setTelemetryState(`REMINDER:${prod.id}`);
      appendMessage(
        'bot',
        `Saved a reminder for ${entry.productName} (${entry.variantLabel}) at $${totalStr} USD est. in ${code}. I can notify you here or help you check out whenever you're ready.`
      );
    },
    [selectedProduct, activeVariant, countryCode, appendMessage]
  );

  const handleRemoveReminder = (variantId) => {
    setReminders((prev) => {
      const next = prev.filter((item) => String(item.variantId) !== String(variantId));
      persistReminders(next);
      return next;
    });
    setTelemetryState('REMINDER_UPDATED');
  };

  const handleGoToStore = () => {
    setTelemetryState(`STORE:${activeVariant?.id || selectedProduct.id}`);
    if (typeof onNavigateTab === 'function') {
      onNavigateTab('merchandise');
    }
    const itemUrl = `${STORE_URL}/merch/${selectedProduct.id}`;
    appendMessage(
      'bot',
      `I brought up the store view for ${selectedProduct.name} (SKU ${activeVariant?.id}). You can also open its direct checkout page below:`,
      { label: `Open ${selectedProduct.name} Checkout`, href: itemUrl }
    );
  };

  const dynamicChips = useMemo(() => {
    const shortName =
      selectedProduct.name.length > 18
        ? selectedProduct.name.split(' ').slice(0, 2).join(' ')
        : selectedProduct.name;

    return [
      {
        label: `About ${shortName}`,
        prompt: `Tell me about ${selectedProduct.name} (${getOptionText(selectedProduct, activeVariant)}) and its price in ${countryCode}.`
      },
      {
        label: `${regionInfo.label} (${regionInfo.rate}) shipping`,
        prompt: `How does shipping and delivery timing work for ${selectedProduct.name} to ${regionInfo.label}?`
      },
      {
        label: 'Save & notify',
        prompt: `Please save a reminder for ${selectedProduct.name} and let me know how notifications work.`
      }
    ];
  }, [selectedProduct, activeVariant, countryCode, regionInfo]);

  const runPrompt = async (rawText) => {
    const trimmed = String(rawText || '').trim();
    if (!trimmed || aiLoading) return;

    setPromptInput('');
    appendMessage('user', trimmed);

    const matchedProduct = detectProductFromText(trimmed, products);
    const detectedRegion = detectRegionFromText(trimmed);

    const focusProduct = matchedProduct || selectedProduct;
    const focusVariant =
      matchedProduct && Array.isArray(matchedProduct.variants) && matchedProduct.variants.length > 0
        ? matchedProduct.variants[0]
        : activeVariant;
    const focusCountry = detectedRegion || countryCode;

    if (matchedProduct && matchedProduct.id !== selectedProduct.id) {
      setSelectedProductId(matchedProduct.id);
    }
    if (focusVariant && String(focusVariant.id) !== String(selectedVariantId)) {
      setSelectedVariantId(String(focusVariant.id));
    }
    if (detectedRegion && detectedRegion !== countryCode) {
      setCountryCode(detectedRegion);
    }

    const focusPrice = Number(focusVariant?.price || 0);
    const focusShip = getShippingUsd(focusCountry);
    const focusTotal = (focusPrice + focusShip).toFixed(2);
    const includePaymentLink = wantsPaymentLink(trimmed);
    const checkoutLink = includePaymentLink
      ? { label: `Checkout ${focusProduct.name} ($${focusTotal})`, href: `${STORE_URL}/merch/${focusProduct.id}` }
      : null;

    if (/\b(remind|reminder|save|notify me)\b/i.test(trimmed)) {
      handleSaveReminder(focusProduct, focusVariant, focusCountry);
    }

    setAiLoading(true);
    setTelemetryState(`ACTIVE:${focusProduct.id}`);

    try {
      const catalogContext = products
        .map((p) => {
          const opts = (p.variants || [])
            .map((v) => `${getOptionText(p, v)}: ${Number(v.price).toFixed(2)} (SKU ${v.id})`)
            .join(', ');
          const desc = p.description ? ` — ${String(p.description).slice(0, 120)}` : '';
          return `${p.name} [${opts}]${desc}`;
        })
        .join(' | ');

      const priorViews = viewedHistory
        .filter((v) => v.id !== focusProduct.id)
        .slice(0, 4)
        .map((v) => `${v.name} (${v.price})`)
        .join(', ');

      const otherCatalogNames = products
        .filter((p) => p.id !== focusProduct.id)
        .map((p) => p.name)
        .slice(0, 6)
        .join(', ');

      const focusDesc = focusProduct.description ? ` Product description: ${focusProduct.description}.` : '';

      const systemInstruction = [
        "You are the courteous, attentive, and persuasive store concierge for RCS Distribution and Retail, LLC.",
        "Speak warmly, naturally, and concisely (2-4 sentences) like a knowledgeable boutique host—never robotic or repetitive.",
        "When asked about a product, share compelling, accurate commentary on its appeal, fit/use, pricing, and practical care (for drinkware like tumblers/mugs/bottles, note hand-washing gently to preserve finish and insulation/print longevity unless explicitly marked dishwasher-safe; for apparel, note gentle/cold wash and low heat/air dry).",
        "When asked about shipping, clearly note regional flat rates (US $5.00, Canada $8.50, International $12.99) plus typical fulfillment/transit expectations (made-to-order/print fulfillment a few business days plus transit).",
        "If the shopper says they aren't buying right now, declines, or says thanks/goodbye, stay gracious and zero-pressure: gently remind them of any other item they looked at earlier if relevant, or ask if they'd like to see other items in the store.",
        "Never invent fake specs or attribute the Mini App FID 3342325 to the shopper."
      ].join(" ");

      const contextPayload = [
        `Current item: ${focusProduct.name} (${getOptionText(focusProduct, focusVariant)}, SKU ${focusVariant?.id}, ${focusPrice.toFixed(2)} USD).${focusDesc}`,
        `Shipping region: ${focusCountry} (${focusShip.toFixed(2)} USD shipping; est. total ${focusTotal} USD).`,
        `Previously viewed items: ${priorViews || 'none yet'}.`,
        `Other store items available: ${otherCatalogNames || 'other merch items'}.`,
        `Saved reminders count: ${reminders.length}.`,
        `Full catalog: ${catalogContext}`,
        buildAssistantItemContext(selectedProduct)
      ].join(" ");

      const recentHistory = messages
        .filter((m) => m.id !== 'init' && typeof m.text === 'string')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch(`${API_BASE}/api/ai/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction,
          history: recentHistory,
          prompt: `${contextPayload}\n\nShopper says: ${trimmed}`
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data?.text === 'string' && data.text.trim()) {
        appendMessage('bot', data.text.trim(), checkoutLink);
      } else {
        const altTip = priorViews
          ? ` You were also checking out ${priorViews} earlier—would you like to revisit that or browse any of our other store items?`
          : ` Would you like to take a look at any of the other items we have in the store?`;
        appendMessage(
          'bot',
          `Happy to help with ${focusProduct.name} (${focusPrice.toFixed(2)} USD, est. ${focusTotal} USD in ${focusCountry}).${altTip}`,
          checkoutLink
        );
      }
    } catch {
      appendMessage(
        'bot',
        `No rush at all on ${focusProduct.name} (${focusPrice.toFixed(2)} USD, est. ${focusTotal} USD in ${focusCountry}). Feel free to ask about shipping, care, or other items in the store whenever you're ready.`,
        checkoutLink
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleAskAssistant = async (e) => {
    e.preventDefault();
    await runPrompt(promptInput);
  };

  return (
    <div
      style={{
        position: 'fixed',
        right: '12px',
        bottom: '12px',
        zIndex: 55,
        maxWidth: 'calc(100vw - 24px)',
        boxSizing: 'border-box',
        fontFamily: 'Inter, system-ui, sans-serif'
      }}
    >
      {isOpen && (
        <div
          role="dialog"
          aria-label="Sovereign Store Assistant"
          style={{
            width: '360px',
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'calc(100dvh - 84px)',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            background: '#0b1220',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            borderRadius: '14px',
            padding: '12px',
            marginBottom: '10px',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.7)',
            color: '#f8fafc'
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontSize: '13px', color: '#38bdf8', display: 'block' }}>
                🛍️ Sovereign Sales & Reminder Guide
              </strong>
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>RCS Distribution & Retail, LLC</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close assistant"
              style={{
                background: 'transparent',
                border: '1px solid #334155',
                color: '#cbd5e1',
                borderRadius: '6px',
                cursor: 'pointer',
                padding: '2px 8px',
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              ✕
            </button>
          </div>

          {/* Compact Telemetry Line */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(15, 23, 42, 0.85)',
              border: '1px solid #1e293b',
              borderRadius: '6px',
              padding: '4px 8px',
              marginBottom: '8px',
              fontSize: '10px',
              fontFamily: 'monospace',
              color: '#7dd3fc'
            }}
          >
            <span>SKU:{activeVariant?.id}</span>
            <span>{regionInfo.label}:{regionInfo.rate}</span>
            <span style={{ color: '#34d399', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {telemetryState}
            </span>
          </div>

          {/* Active Item Summary */}
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px' }}>
            <img
              src={getThumbUrl(selectedProduct)}
              alt={selectedProduct.name}
              width={52}
              height={52}
              style={{
                width: '52px',
                height: '52px',
                objectFit: 'contain',
                background: '#ffffff',
                borderRadius: '8px',
                flexShrink: 0
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: '#f8fafc',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                {selectedProduct.name}
              </div>
              <div style={{ fontSize: '12px', color: '#7dd3fc' }}>
                Item: ${unitPrice.toFixed(2)} + Ship ({regionInfo.label}): ${shippingUsd.toFixed(2)}
              </div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#34d399' }}>
                Est. Total: ${estimatedTotal} USD
              </div>
            </div>
          </div>

          {/* Product & Region Selectors */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) 86px',
              gap: '6px',
              marginBottom: '8px'
            }}
          >
            <select
              aria-label="Choose product"
              value={selectedProduct.id}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setTelemetryState(`ITEM:${e.target.value}`);
              }}
              style={{
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                padding: '6px 8px',
                borderRadius: '8px',
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid #334155',
                fontSize: '12px'
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Shipping region"
              value={countryCode}
              onChange={(e) => {
                setCountryCode(e.target.value);
                setTelemetryState(`REGION:${e.target.value}`);
              }}
              style={{
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                padding: '6px',
                borderRadius: '8px',
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid #334155',
                fontSize: '12px'
              }}
            >
              <option value="US">US ($5)</option>
              <option value="CA">CA ($8.50)</option>
              <option value="GB">Intl ($12.99)</option>
            </select>
          </div>

          {variants.length > 1 && (
            <select
              aria-label="Choose variant"
              value={String(activeVariant.id)}
              onChange={(e) => {
                setSelectedVariantId(e.target.value);
                setTelemetryState(`SKU:${e.target.value}`);
              }}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '6px 8px',
                borderRadius: '8px',
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid #334155',
                fontSize: '12px',
                marginBottom: '8px'
              }}
            >
              {variants.map((v) => (
                <option key={v.id} value={String(v.id)}>
                  {getOptionText(selectedProduct, v)} — ${Number(v.price).toFixed(2)}
                </option>
              ))}
            </select>
          )}

          {/* Primary Actions */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
            <button
              type="button"
              onClick={() => handleSaveReminder()}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '7px 8px',
                borderRadius: '8px',
                border: '1px solid #38bdf8',
                background: 'rgba(2, 132, 199, 0.25)',
                color: '#e0f2fe',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              ⏰ Save Reminder
            </button>

            <button
              type="button"
              onClick={handleGoToStore}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '7px 8px',
                borderRadius: '8px',
                border: '1px solid #10b981',
                background: 'linear-gradient(135deg, #059669, #10b981)',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              🛒 Open Store
            </button>
          </div>

          {/* Direct Item Link Below Open Store */}
          <a
            href={`${STORE_URL}/merch/${selectedProduct.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 9px',
              marginBottom: '8px',
              borderRadius: '8px',
              background: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              color: '#7dd3fc',
              fontSize: '11px',
              textDecoration: 'none',
              boxSizing: 'border-box'
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              🔗 /merch/{selectedProduct.id}
            </span>
            <span style={{ fontFamily: 'monospace', color: '#34d399', flexShrink: 0 }}>
              SKU {activeVariant?.id} ↗
            </span>
          </a>

          {/* Saved Reminders List */}
          {reminders.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
                marginBottom: '8px'
              }}
            >
              {reminders.map((item) => (
                <div
                  key={String(item.variantId)}
                  style={{
                    background: 'rgba(15, 23, 42, 0.9)',
                    border: '1px solid rgba(168, 85, 247, 0.4)',
                    borderRadius: '8px',
                    padding: '5px 8px',
                    fontSize: '11px',
                    color: '#e9d5ff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProductId(item.productId);
                      if (item.variantId) setSelectedVariantId(String(item.variantId));
                      if (item.countryCode) setCountryCode(item.countryCode);
                      setTelemetryState(`RECALL:${item.productId}`);
                    }}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#e9d5ff',
                      padding: 0,
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '11px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    Saved: <strong>{item.productName}</strong> (${item.estimatedTotal})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveReminder(item.variantId)}
                    aria-label={`Remove reminder for ${item.productName}`}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#cbd5e1',
                      cursor: 'pointer',
                      fontSize: '11px',
                      padding: '0 2px',
                      flexShrink: 0
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Optional Frame Actions */}
          {fcContext?.user && (
            <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
              {typeof onEnableNotifications === 'function' && (
                <button
                  type="button"
                  onClick={onEnableNotifications}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: '1px solid #a855f7',
                    background: 'rgba(124, 58, 237, 0.25)',
                    color: '#f3e8ff',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  🔔 Frame Alerts
                </button>
              )}
              {typeof onShareCast === 'function' && (
                <button
                  type="button"
                  onClick={onShareCast}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: '1px solid #8b5cf6',
                    background: 'rgba(76, 29, 149, 0.35)',
                    color: '#ede9fe',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  🔮 Share Cast
                </button>
              )}
            </div>
          )}

          {/* Light Context Chips */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
            {dynamicChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => runPrompt(chip.prompt)}
                style={{
                  padding: '4px 8px',
                  borderRadius: '999px',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  background: '#0f172a',
                  color: '#bae6fd',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Conversation Feed */}
          <div
            style={{
              minHeight: '72px',
              maxHeight: '132px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginBottom: '8px',
              padding: '8px',
              background: '#06080d',
              borderRadius: '8px',
              border: '1px solid #1e293b',
              boxSizing: 'border-box'
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                style={{
                  fontSize: '12px',
                  lineHeight: 1.4,
                  color: m.role === 'user' ? '#7dd3fc' : '#e2e8f0',
                  textAlign: m.role === 'user' ? 'right' : 'left',
                  wordBreak: 'break-word'
                }}
              >
                <div>{m.text}</div>
                {m.link && (
                  <a
                    href={m.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-block',
                      marginTop: '4px',
                      color: '#34d399',
                      fontSize: '11px',
                      fontWeight: 600,
                      textDecoration: 'underline'
                    }}
                  >
                    {m.link.label} ↗
                  </a>
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input */}
          <form onSubmit={handleAskAssistant} style={{ display: 'flex', gap: '6px' }}>
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={`Ask anything about ${selectedProduct.name}...`}
              aria-label="Ask store assistant"
              style={{
                flex: 1,
                minWidth: 0,
                boxSizing: 'border-box',
                padding: '7px 9px',
                borderRadius: '8px',
                background: '#0f172a',
                color: '#f8fafc',
                border: '1px solid #334155',
                fontSize: '12px'
              }}
            />
            <button
              type="submit"
              disabled={aiLoading}
              style={{
                padding: '7px 11px',
                borderRadius: '8px',
                border: '1px solid #38bdf8',
                background: '#0284c7',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                cursor: aiLoading ? 'wait' : 'pointer',
                flexShrink: 0
              }}
            >
              {aiLoading ? '...' : 'Ask'}
            </button>
          </form>
        </div>
      )}

      {/* Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        style={{
          marginLeft: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: 'linear-gradient(135deg, #0284c7, #2563eb)',
          color: '#ffffff',
          border: '1px solid #38bdf8',
          borderRadius: '999px',
          padding: '10px 16px',
          fontSize: '13px',
          fontWeight: 700,
          cursor: 'pointer',
          boxShadow: '0 8px 24px rgba(2, 132, 199, 0.4)'
        }}
      >
        <span>💬 Store & Reminders</span>
        {reminders.length > 0 && !isOpen && (
          <span
            style={{
              background: '#10b981',
              color: '#052e16',
              borderRadius: '999px',
              padding: '1px 7px',
              fontSize: '11px',
              fontWeight: 800
            }}
          >
            {reminders.length} Saved
          </span>
        )}
      </button>
    </div>
  );
}
