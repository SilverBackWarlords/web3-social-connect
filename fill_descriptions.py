import json

DESC = {
    "Stainless steel tumbler": "Stainless steel tumbler with a custom design. Insulated to keep drinks hot or cold.",
    "Black Glossy Mug": "Black glossy ceramic mug with a custom design and a comfortable handle.",
    "Tapered stainless steel tumbler": "Tapered stainless steel tumbler with a custom design. Fits most cup holders.",
    "Unisex garment-dyed vintage hoodie": "Unisex garment-dyed hoodie with a relaxed vintage look and a custom design.",
    "Dad hat": "Low-profile dad hat with a custom design and an adjustable strap.",
    "Laptop Sleeve": "Laptop sleeve with a custom design to protect your device from scratches and bumps.",
    "White glossy mug": "White glossy ceramic mug with a custom design and a comfortable handle.",
    "Unisex classic tee": "Unisex classic tee in a relaxed everyday fit with a custom design.",
    "Copper Vacuum Insulated Bottle": "Vacuum insulated bottle with a copper finish and a custom design. Keeps drinks hot or cold.",
    "Scented soy candle": "Scented soy candle in a glass jar with a custom label.",
}

with open("products.json") as f:
    products = json.load(f)

for p in products:
    p["description"] = DESC.get(p["title"], p["description"])

with open("products.json", "w") as f:
    json.dump(products, f, indent=2)

print("Updated", len(products), "products")
