import json, html, pathlib

SITE = "https://web3-social-connect.web.app"
OUT = pathlib.Path("public/merch")

with open("products.json") as f:
    products = json.load(f)

for p in products:
    p_id = html.escape(p["id"])
    title = html.escape(p["title"])
    desc = html.escape(p["description"])
    
    # Ensure image is absolute or correctly rooted
    raw_image = p.get("image", "")
    if raw_image.startswith("/"):
        image = f"{SITE}{raw_image}"
    else:
        image = html.escape(raw_image)

    price_val = float(p["price"])
    price_str = f'{price_val:.2f}'
    url = f'{SITE}/merch/{p["id"]}'
    
    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | RCS Distribution and Retail</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<style>
body{{font-family:system-ui,sans-serif;max-width:640px;margin:2rem auto;padding:0 1rem;color:#111}}
img{{max-width:100%;height:auto;border-radius:8px;background:#f3f4f6}}
.price{{font-size:1.5rem;font-weight:700;margin:1rem 0}}
.buy-btn{{display:inline-block;background:#0070ba;color:#fff;border:none;padding:.8rem 1.6rem;border-radius:8px;font-size:1rem;font-weight:700;cursor:pointer;width:100%;text-align:center}}
.buy-btn:hover{{background:#003087}}
</style>
</head>
<body>
<h1>{title}</h1>
<img src="{image}" alt="{title}" onerror="this.src='https://via.placeholder.com/400?text=RCS+Merch'">
<p>{desc}</p>
<p class="price">${price_str} USD</p>
<button id="paypal-btn" class="buy-btn">Buy with PayPal</button>

<script>
document.getElementById('paypal-btn').addEventListener('click', async () => {{
  const btn = document.getElementById('paypal-btn');
  btn.disabled = true;
  btn.innerText = 'Connecting to PayPal...';

  try {{
    const response = await fetch('https://web3-social-connect.onrender.com/api/create-paypal-order', {{
      method: 'POST',
      headers: {{ 'Content-Type': 'application/json' }},
      body: JSON.stringify({{
        productKey: "{p_id}",
        itemName: "{title}",
        price: {price_val},
        image: "{image}"
      }})
    }});

    const data = await response.json();
    if (data.url) {{
      window.location.href = data.url;
    }} else {{
      alert('PayPal Error: ' + (data.error || 'Could not initialize checkout.'));
      btn.disabled = false;
      btn.innerText = 'Buy with PayPal';
    }}
  }} catch (err) {{
    console.error('Error:', err);
    alert('Server connection error. Check Render logs.');
    btn.disabled = false;
    btn.innerText = 'Buy with PayPal';
  }}
}});
</script>
</body>
</html>
"""
    d = OUT / p["id"]
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(page)
    print("wrote", d / "index.html")
