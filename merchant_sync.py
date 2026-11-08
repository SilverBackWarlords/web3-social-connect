import json, os, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

ACCOUNT_ID = "5829560910"
DATA_SOURCE_ID = "10793063131"
BRAND = "RCS Distribution and Retail"

creds = service_account.Credentials.from_service_account_file(
    os.environ["GOOGLE_APPLICATION_CREDENTIALS"],
    scopes=["https://www.googleapis.com/auth/content"],
)
session = AuthorizedSession(creds)

def register(email):
    url = (f"https://merchantapi.googleapis.com/accounts/v1/accounts/"
           f"{ACCOUNT_ID}/developerRegistration:registerGcp")
    r = session.post(url, json={"developerEmail": email})
    print(r.status_code, r.text)

def sync():
    url = (f"https://merchantapi.googleapis.com/products/v1/accounts/{ACCOUNT_ID}"
           f"/productInputs:insert"
           f"?dataSource=accounts/{ACCOUNT_ID}/dataSources/{DATA_SOURCE_ID}")
    with open("products.json") as f:
        products = json.load(f)
    if not products:
        print("products.json is empty, nothing to upload")
        return
    for p in products:
        body = {
            "offerId": p["id"],
            "contentLanguage": "en",
            "feedLabel": "US",
            "productAttributes": {
                "title": p["title"],
                "description": p["description"],
                "link": p["link"],
                "imageLink": p["image"],
                "availability": "IN_STOCK",
                "condition": "NEW",
                "brand": BRAND,
                "identifierExists": False,
                "price": {
                    "amountMicros": str(round(p["price"] * 1_000_000)),
                    "currencyCode": "USD",
                },
            },
        }
        r = session.post(url, json=body)
        print(p["id"], r.status_code, "" if r.ok else r.text)

if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "register":
        register(sys.argv[2])
    else:
        sync()
