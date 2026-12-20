import products from "../config/products.json";

const STORE_URL = "https://silverbackwarlords.github.io/";
const BRAND_NAME = "Official RCS Distribution and Retail, LLC";

// Add rich descriptions keyed by product id, sku, or lowercase title/name
const PRODUCT_COPY_MAP = {
  "stainless-steel-tumbler":
    "Insulated stainless steel tumbler built for hot or cold drinks on the go with a secure lid.",
  "5619140698":
    "Insulated stainless steel tumbler built for hot or cold drinks on the go with a secure lid.",
  "laptop-sleeve":
    "Padded, lightweight laptop sleeve designed to protect everyday devices from scratches and bumps.",
  "white-glossy-mug":
    "Durable ceramic glossy mug for daily coffee or tea, finished with crisp Sovereign Merch branding.",
  "unisex-classic-tee":
    "Everyday unisex classic t-shirt offering a comfortable, structured fit for casual or event wear.",
  "copper-vacuum-insulated-bottle":
    "Copper-lined vacuum insulated bottle engineered to keep beverages hot or ice-cold for hours."
};

function findCopyOverride(item) {
  if (!item) return "";
  const keys = [
    item.id,
    item.defaultSku,
    item.sku,
    item.slug,
    typeof item.title === "string" ? item.title.trim().toLowerCase() : "",
    typeof item.name === "string" ? item.name.trim().toLowerCase() : ""
  ]
    .filter(Boolean)
    .map((k) => String(k));

  for (const key of keys) {
    if (PRODUCT_COPY_MAP[key]) return PRODUCT_COPY_MAP[key];
  }
  return "";
}

function resolveCandidate(input) {
  if (!input) return null;
  if (typeof input === "object") {
    const matched = products.find(
      (p) =>
        p.id === input.id ||
        p.sku === String(input.sku || input.defaultSku || "") ||
        p.defaultSku === String(input.defaultSku || input.sku || "")
    );
    return matched ? { ...matched, ...input } : input;
  }
  return (
    products.find(
      (p) =>
        p.id === input ||
        p.sku === String(input) ||
        p.defaultSku === String(input)
    ) || null
  );
}

export function getMerchItem(itemOrId) {
  const item = resolveCandidate(itemOrId);
  if (!item) return null;

  const firstVariant = Array.isArray(item.variants) && item.variants.length > 0 ? item.variants[0] : null;
  const title = item.title || item.name || "RCS Official Merch";
  const sku = String(item.defaultSku || item.sku || firstVariant?.sku || firstVariant?.id || item.id || "");
  const rawPrice = item.price ?? firstVariant?.price ?? "0.00";
  const numericPrice = parseFloat(String(rawPrice).replace(/[^0-9.]/g, "")) || 0;
  const image = item.image || item.thumbnail_url || firstVariant?.image || `${STORE_URL}og-image.png`;
  const link = item.link || STORE_URL;
  const overrideCopy = findCopyOverride(item);
  const description =
    overrideCopy ||
    (item.shortDescription && item.shortDescription.trim()) ||
    (item.description && item.description.trim()) ||
    `${title} available from ${BRAND_NAME}.`;

  return {
    ...item,
    title,
    defaultSku: sku,
    sku,
    price: numericPrice.toFixed(2),
    numericPrice,
    currency: "USD",
    image,
    link,
    description,
  };
}

export function buildProductJsonLd(item) {
  const normalized = getMerchItem(item);
  if (!normalized) return null;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: normalized.title,
    image: [normalized.image],
    description: normalized.description,
    sku: normalized.sku,
    url: normalized.link,
    brand: {
      "@type": "Brand",
      name: BRAND_NAME,
    },
    offers: {
      "@type": "Offer",
      url: normalized.link,
      priceCurrency: normalized.currency,
      price: normalized.numericPrice.toFixed(2),
      availability: "https://schema.org/InStock",
    },
  };
}

export function buildAssistantItemContext(item) {
  const normalized = getMerchItem(item);
  if (!normalized) return "";

  return [
    `Product: ${normalized.title}`,
    `SKU: ${normalized.sku}`,
    `Price: $${normalized.price} USD`,
    `Summary: ${normalized.description}`,
    `Store Link: ${normalized.link}`,
  ].join("\n");
}
