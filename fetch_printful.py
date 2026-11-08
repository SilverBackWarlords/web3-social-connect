import json, re, requests

STORE_ID = "19013583"
SITE = "https://web3-social-connect.web.app"

# Read PRINTFUL_TOKEN from your .env file
token = None
with open(".env") as f:
    for line in f:
        if line.startswith("PRINTFUL_TOKEN="):
            token = line.split("=", 1)[1].strip().strip('"').strip("'")
if not token:
    raise SystemExit("PRINTFUL_TOKEN not found in .env")

headers = {"Authorization": f"Bearer {token}", "X-PF-Store-Id": STORE_ID}
base = "https://api.printful.com"

def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

# 1. List all products (paged)
items, offset = [], 0
while True:
    r = requests.get(f"{base}/store/products",
                     headers=headers, params={"offset": offset, "limit": 100})
    r.raise_for_status()
    data = r.json()
    items += data["result"]
    offset += 100
    if offset >= data["paging"]["total"]:
        break

# 2. Fetch each product's details for price and image
products = []
for item in items:
    r = requests.get(f"{base}/store/products/{item['id']}", headers=headers)
    r.raise_for_status()
    detail = r.json()["result"]
    variants = detail["sync_variants"]

    price = min(float(v["retail_price"]) for v in variants)

    image = item.get("thumbnail_url", "")
    for f in variants[0].get("files", []):
        if f.get("type") == "preview" and f.get("preview_url"):
            image = f["preview_url"]
            break

    slug = slugify(item["name"])
    products.append({
        "id": slug,
        "title": item["name"],
        "description": "TODO: add a product description",
        "price": price,
        "image": image,
        "link": f"{SITE}/merch/{slug}",
    })
    print("found:", item["name"], price)

with open("products.json", "w") as f:
    json.dump(products, f, indent=2)
print(f"Wrote {len(products)} products to products.json")
