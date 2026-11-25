import fs from "fs";
import path from "path";

const pfRaw = JSON.parse(fs.readFileSync("products.printful.json", "utf8"));
const products = Array.isArray(pfRaw)
  ? pfRaw
  : (Array.isArray(pfRaw.products) ? pfRaw.products : (pfRaw.items || []));

if (!products.length) {
  console.error("No products found in products.printful.json");
  process.exit(1);
}

// 1. Sync public/merch-snapshot.json
const snapshot = {
  generatedAt: new Date().toISOString(),
  products: products.map((p) => ({
    id: p.id,
    name: p.name,
    image: `/merch/${p.id}-400w.webp`,
    variants: (p.variants || []).map((v) => ({
      id: v.sync_variant_id || v.id,
      name: v.name,
      price: Number(v.price).toFixed(2)
    }))
  }))
};
fs.writeFileSync("public/merch-snapshot.json", JSON.stringify(snapshot, null, 2));

// 2. Sync products.json and public/products.json
const publicCatalog = products.map((p) => {
  const prices = (p.variants || []).map((v) => Number(v.price));
  const minPrice = prices.length ? Math.min(...prices).toFixed(2) : "0.00";
  return {
    id: p.id,
    title: p.name,
    price: `${minPrice} USD`,
    image: `https://web3-social-connect.web.app/merch/${p.id}-400w.webp`,
    link: `https://web3-social-connect.web.app/merch/${p.id}`,
    defaultSku: String(p.variants?.[0]?.sync_variant_id || p.variants?.[0]?.id || "")
  };
});
fs.writeFileSync("products.json", JSON.stringify(publicCatalog, null, 2));
fs.writeFileSync("public/products.json", JSON.stringify(publicCatalog, null, 2));

// 3. Regenerate public/merch/<slug>/index.html for every product
for (const p of products) {
  const dir = path.join("public", "merch", p.id);
  fs.mkdirSync(dir, { recursive: true });

  const variants = (p.variants || []).map((v) => {
    const rawName = String(v.name || p.name);
    const label = rawName.startsWith(p.name)
      ? (rawName.slice(p.name.length).replace(/^\s*\/\s*/, "") || "Standard")
      : rawName;
    return {
      id: String(v.sync_variant_id || v.id || ""),
      label,
      price: Number(v.price).toFixed(2)
    };
  });

  const first = variants[0] || { id: "", label: "Standard", price: "0.00" };
  const optionsHtml = variants
    .map((v) => `<option value="${v.id}" data-price="${v.price}">${v.label} — $${v.price} USD</option>`)
    .join("\n      ");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.name} | RCS Distribution and Retail, LLC</title>
<meta name="description" content="Official ${p.name} from RCS Distribution and Retail, LLC. Printed and fulfilled on demand.">
<link rel="canonical" href="https://web3-social-connect.web.app/merch/${p.id}">
<style>
body{font-family:Inter,system-ui,sans-serif;max-width:560px;margin:2rem auto;padding:0 1rem;background:#06080d;color:#f8fafc}
.card{background:#0f172a;border:1px solid rgba(56,189,248,.35);border-radius:14px;padding:20px}
img{width:100%;max-height:360px;object-fit:contain;border-radius:10px;background:#fff}
h1{font-size:1.5rem;margin:1rem 0 .4rem;color:#38bdf8}
.meta{font-size:.9rem;color:#94a3b8;margin-bottom:1rem}
.price{font-size:1.35rem;font-weight:800;color:#34d399;margin:.75rem 0}
select{width:100%;padding:.65rem;border-radius:8px;background:#06080d;color:#f8fafc;border:1px solid #334155;margin-bottom:.75rem;font-size:.95rem}
.buy-btn{display:block;width:100%;background:#0070ba;color:#fff;border:none;padding:.85rem 1.4rem;border-radius:8px;font-size:1rem;font-weight:700;cursor:pointer}
.buy-btn:hover{background:#003087}
.back{display:inline-block;margin-top:1rem;color:#7dd3fc;text-decoration:none;font-size:.9rem}
</style>
</head>
<body>
<div class="card">
  <img src="/merch/${p.id}-400w.webp" alt="${p.name}" onerror="this.src=\x27/merch/${p.id}.png\x27">
  <h1>${p.name}</h1>
  <div class="meta">SKU: <span id="sku-label">${first.id}</span> &bull; Official RCS Distribution and Retail, LLC</div>
  ${variants.length > 1 ? `<label for="variant-select" style="display:block;font-size:.85rem;margin-bottom:.35rem;color:#cbd5e1">Select Option</label>\n  <select id="variant-select">\n      ${optionsHtml}\n  </select>` : ""}
  <label for="region-select" style="display:block;font-size:.85rem;margin-bottom:.35rem;color:#cbd5e1">Shipping Region</label>
  <select id="region-select">
    <option value="US">United States ($5.00 shipping)</option>
    <option value="CA">Canada ($8.50 shipping)</option>
    <option value="GB">International ($12.99 shipping)</option>
  </select>
  <p class="price" id="price-display">$${first.price} USD + $5.00 shipping</p>
  <button id="paypal-btn" class="buy-btn">Buy with PayPal</button>
  <a class="back" href="/?tab=merchandise&product=${p.id}">&larr; Back to Full Store</a>
</div>
<script>
const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "" : "https://web3-social-connect.onrender.com";
const variantSel = document.getElementById("variant-select");
const regionSel = document.getElementById("region-select");
const priceDisplay = document.getElementById("price-display");
const skuLabel = document.getElementById("sku-label");
const defaultSku = "${first.id}";
const defaultPrice = ${first.price};

function getShip(c) { return c === "CA" ? 8.50 : (c === "US" ? 5.00 : 12.99); }
function currentSku() { return variantSel ? variantSel.value : defaultSku; }
function currentPrice() { return variantSel ? Number(variantSel.selectedOptions[0].dataset.price) : defaultPrice; }
function refreshPrice() {
  const p = currentPrice();
  const s = getShip(regionSel.value);
  skuLabel.textContent = currentSku();
  priceDisplay.textContent = "$" + p.toFixed(2) + " USD + $" + s.toFixed(2) + " shipping ($" + (p + s).toFixed(2) + " total)";
}
if (variantSel) variantSel.addEventListener("change", refreshPrice);
regionSel.addEventListener("change", refreshPrice);

document.getElementById("paypal-btn").addEventListener("click", async () => {
  const btn = document.getElementById("paypal-btn");
  btn.disabled = true;
  btn.textContent = "Connecting to PayPal...";
  try {
    const res = await fetch(API_BASE + "/api/create-paypal-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productKey: currentSku(),
        countryCode: regionSel.value
      })
    });
    const data = await res.json();
    const approveUrl = data.url || data.approveUrl;
    if (approveUrl) {
      window.location.href = approveUrl;
    } else {
      alert("PayPal Error: " + (data.error || "Could not initialize checkout."));
      btn.disabled = false;
      btn.textContent = "Buy with PayPal";
    }
  } catch (err) {
    alert("Checkout connection error.");
    btn.disabled = false;
    btn.textContent = "Buy with PayPal";
  }
});
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(dir, "index.html"), html);
}

console.log(`Synced ${products.length} products, snapshots, and /merch/<slug>/index.html pages.`);
