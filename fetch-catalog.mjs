import 'dotenv/config';

async function run() {
  const token = process.env.PRINTFUL_TOKEN;
  const storeId = process.env.PRINTFUL_STORE_ID;
  const headers = { 'Authorization': `Bearer ${token}` };
  if (storeId) headers['X-PF-Store-Id'] = storeId;

  const res = await fetch('https://api.printful.com/store/products', { headers });
  const data = await res.json();

  if (!data.result) {
    console.log('Error fetching store products:', data);
    return;
  }

  for (const item of data.result) {
    const detailRes = await fetch(`https://api.printful.com/store/products/${item.id}`, { headers });
    const detailData = await detailRes.json();
    const prod = detailData.result?.sync_product;
    const vars = detailData.result?.sync_variants || [];

    console.log(`\n========================================`);
    console.log(`Product: ${prod?.name} (Store ID: ${item.id})`);
    console.log(`========================================`);
    vars.forEach(v => {
      console.log(`  Variant ID: ${v.id} | Name: ${v.name} | Size: ${v.size || 'N/A'} | Color: ${v.color || 'N/A'}`);
    });
  }
}

run();
