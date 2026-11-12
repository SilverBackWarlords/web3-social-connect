import fs from 'node:fs';
const H = { Authorization: `Bearer ${process.env.PRINTFUL_API_TOKEN}`, 'X-PF-Store-Id': process.env.PRINTFUL_STORE_ID };
const api = async (p) => {
  const r = await fetch('https://api.printful.com' + p, { headers: H });
  const j = await r.json();
  if (!r.ok) throw new Error(`${p} ${r.status} ${JSON.stringify(j.error || j)}`);
  return j.result;
};
fs.mkdirSync('public/merch', { recursive: true });
const out = [];
for (const p of await api('/store/products?limit=100')) {
  const d = await api('/store/products/' + p.id);
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const url = d.sync_product.thumbnail_url;
  const ext = new URL(url).pathname.split('.').pop() || 'jpg';
  fs.writeFileSync(`public/merch/${slug}.${ext}`, Buffer.from(await (await fetch(url)).arrayBuffer()));
  out.push({
    id: slug, name: p.name, image: `/merch/${slug}.${ext}`,
    variants: d.sync_variants.map(v => ({
      sync_variant_id: v.id, name: v.name, price: v.retail_price,
      currency: v.currency, available: v.availability_status === 'active'
    }))
  });
}
fs.writeFileSync('products.printful.json', JSON.stringify(out, null, 2));
console.log(out.length, 'products written');
