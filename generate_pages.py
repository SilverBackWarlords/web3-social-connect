import json, html, pathlib

SITE = "https://web3-social-connect.web.app"
BUY_URL = SITE + "/"   # change to the page where people actually buy
OUT = pathlib.Path("public/merch")

with open("products.json") as f:
    products = json.load(f)

for p in products:
    title = html.escape(p["title"])
    desc = html.escape(p["description"])
    image = html.escape(p["image"])
    price = f'{p["price"]:.2f}'
    url = f'{SITE}/merch/{p["id"]}'
    ld = json.dumps({
        "@context": "https://schema.org",
        "@type": "Product",
        "name": p["title"],
        "description": p["description"],
        "image": p["image"],
        "offers": {
            "@type": "Offer",
            "price": price,
            "priceCurrency": "USD",
            "availability": "https://schema.org/InStock",
            "url": url,
        },
    })
    page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | RCS Distribution and Retail</title>
<meta name="description" content="{desc}">
<link rel="canonical" href="{url}">
<script type="application/ld+json">{ld}</script>
<style>
body{{font-family:system-ui,sans-serif;max-width:640px;margin:2rem auto;padding:0 1rem;color:#111}}
img{{max-width:100%;height:auto}}
.price{{font-size:1.5rem;font-weight:700;margin:1rem 0}}
.buy{{display:inline-block;background:#111;color:#fff;padding:.8rem 1.6rem;border-radius:8px;text-decoration:none}}
</style>
</head>
<body>
<h1>{title}</h1>
<img src="{image}" alt="{title}">
<p>{desc}</p>
<p class="price">${price}</p>
<a class="buy" href="{BUY_URL}">Buy now</a>
</body>
</html>
"""
    d = OUT / p["id"]
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(page)
    print("wrote", d / "index.html")
