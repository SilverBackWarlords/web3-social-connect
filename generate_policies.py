#!/usr/bin/env python3
"""Writes terms, privacy, refund, shipping and contact pages into public/.

1. Fill in the settings block below (every REQUIRED line).
2. Run:  python generate_policies.py
Existing pages are saved once as <name>.bak before being replaced.
"""
import datetime, html, pathlib, shutil, sys

# ======================= FILL THESE IN =======================
BUSINESS_NAME = "RCS DISTRIBUTION AND RETAIL, LLC"
BRAND = "Sovereign Hub & Gemini DApp Companion"
GOVERNING_STATE = "Michigan"

CONTACT_EMAIL = "rcsoneshop@gmail.com"     # REQUIRED  e.g. support@yourdomain.com
CONTACT_PHONE = "+1 (248) 382-8317"     # optional  e.g. (313) 555-0100
MAIL_ADDRESS = "11619 Belle Terre St., Suite 101, Detroit, MI 48204"      # REQUIRED  street, city, state ZIP (a real, receiving address)
RESPONSE_TIME = "2 business days"   # only keep a number you will actually meet

RETURN_WINDOW_DAYS = 30             # days after delivery to report a problem
CHANGE_OF_MIND_RETURNS = False      # True only if you really accept returns for size/changed mind
REFUND_ISSUE_DAYS = 5               # business days to issue an approved refund

SHIP_COUNTRIES = "the United States"    # REQUIRED  e.g. "the United States"
SHIP_COST_TEXT = "Shipping is calculated at checkout based on the items, their weight and your destination."    # REQUIRED  e.g. "Shipping is calculated at checkout based on weight and destination."
PRODUCTION_TIME = "typically 2-7 business days"   # REQUIRED  e.g. "2-5 business days" (check your print partner's current estimate)
DELIVERY_TIME = "typically 3-8 business days within the United States, depending on the shipping method"     # REQUIRED  e.g. "3-8 business days after production within the U.S."

PASS_TEXT = "The Sovereign Access Pass is a one-time digital pass. You can pay $0.75 USD by card through Stripe, or 0.0003 ETH on Base Mainnet. The ETH price is fixed in ETH, so its dollar value moves with the market. It is limited to one pass per wallet or identity. The pass removes the tap limit in the app and adds 50.00 Gold Points to your in-app balance. It is a digital product that is delivered instantly, and nothing is shipped."         # REQUIRED  exactly what the $0.75 pass gives the user
GOLD_BALANCE_TEXT = "Gold Points (shown in the app with a g symbol) are an in-app score for our tap-to-earn game, recorded on our own ledger. They are not physical gold, they are not a claim on any gold we hold, they have no cash value, and they cannot be redeemed for gold, cash or cryptocurrency. If we ever offer a redemption program, it will have its own written terms published before it starts." # REQUIRED  what the in-app Gold Balance really is and whether it can be redeemed
BULLION_TEXT = "The 1 gram gold item is not currently available for purchase. We will update this page with exactly what is sold, who supplies it and how it is delivered before we offer it again."      # REQUIRED  exactly what a buyer of the 1g gold item receives, from whom, and how it is delivered
BULLION_REFUND_TEXT = "We are not currently accepting orders for the gold item. If you were charged for one, email us and we will refund you in full."  # REQUIRED  cancellation and refund rules for the gold item
# =============================================================

REQUIRED = ["CONTACT_EMAIL", "MAIL_ADDRESS", "SHIP_COUNTRIES", "SHIP_COST_TEXT",
            "PRODUCTION_TIME", "DELIVERY_TIME", "PASS_TEXT", "GOLD_BALANCE_TEXT",
            "BULLION_TEXT", "BULLION_REFUND_TEXT"]
missing = [k for k in REQUIRED if not str(globals()[k]).strip()]
if missing:
    print("Fill these in at the top of generate_policies.py first:")
    for k in missing:
        print("  -", k)
    sys.exit(1)

E = html.escape
DATE = datetime.date.today().strftime("%B %d, %Y").replace(" 0", " ")
BIZ, BRANDX, EMAIL, ADDR = E(BUSINESS_NAME), E(BRAND), E(CONTACT_EMAIL), E(MAIL_ADDRESS)
PHONE_LINE = f"<br>Phone: {E(CONTACT_PHONE)}" if CONTACT_PHONE.strip() else ""
STATE = E(GOVERNING_STATE)
DAYS = int(RETURN_WINDOW_DAYS)

CSS = """
body { background-color: #06080d; color: #f8fafc; font-family: Inter, system-ui, sans-serif; margin: 0; padding: 40px 20px; line-height: 1.6; }
.container { max-width: 800px; margin: 0 auto; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(56, 189, 248, 0.2); padding: 32px; border-radius: 12px; }
h1, h2 { color: #38bdf8; }
a { color: #fbbf24; }
ul { padding-left: 22px; }
.foot { margin-top: 32px; padding-top: 16px; border-top: 1px solid rgba(30, 41, 59, 0.8); font-size: 14px; color: #94a3b8; }
"""


def page(title, body):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{title} - Sovereign Hub</title>
  <style>{CSS}</style>
</head>
<body>
  <div class="container">
{body}
    <div class="foot">
      <p><a href="/terms.html">Terms of Service</a> &bull; <a href="/privacy.html">Privacy Policy</a> &bull; <a href="/refund.html">Refund &amp; Returns</a> &bull; <a href="/shipping.html">Shipping</a> &bull; <a href="/contact.html">Contact</a></p>
      <p>{BIZ} &bull; {ADDR} &bull; <a href="mailto:{EMAIL}">{EMAIL}</a></p>
      <p><a href="/">&larr; Return to Sovereign Hub</a></p>
    </div>
  </div>
</body>
</html>
"""


TERMS = f"""
    <h1>Terms of Service</h1>
    <p><strong>Last updated:</strong> {DATE}</p>
    <p>These Terms govern your use of {BRANDX} (the &ldquo;Service&rdquo;), operated by <strong>{BIZ}</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using the Service, connecting a wallet, or placing an order, you agree to these Terms. If you do not agree, please do not use the Service.</p>

    <h2>1. Eligibility</h2>
    <p>You must be at least 18 years old, or the age of majority where you live, to use the Service or buy anything from us.</p>

    <h2>2. What the Service includes</h2>
    <ul>
      <li>A web and Farcaster Mini App with a tap-to-earn game, a fleet simulator and social features.</li>
      <li>An online store for merchandise and for the gold item described below.</li>
      <li>A digital pass and on-chain verification tools that run on Base Mainnet.</li>
    </ul>

    <h2>3. In-app Gold Balance</h2>
    <p>{E(GOLD_BALANCE_TEXT)}</p>

    <h2>4. Digital pass</h2>
    <p>{E(PASS_TEXT)}</p>

    <h2>5. Merchandise orders</h2>
    <p>Merchandise is made to order and shipped by a third-party fulfillment partner. Prices are in U.S. dollars. Shipping charges and any taxes that apply are shown at checkout before you pay. Product images show the design, and colors can vary slightly between screens and printed items. If we cannot fill an order (for example, because of a pricing error or an item becoming unavailable), we will tell you and refund you in full. See our <a href="/shipping.html">Shipping Policy</a> and <a href="/refund.html">Refund &amp; Returns Policy</a>.</p>

    <h2>6. Gold item</h2>
    <p>{E(BULLION_TEXT)}</p>
    <p>Refunds and cancellations for this item are described in our <a href="/refund.html">Refund &amp; Returns Policy</a>.</p>

    <h2>7. Blockchain transactions and wallets</h2>
    <ul>
      <li>Transactions on Base Mainnet are public and cannot be reversed by us or anyone else once confirmed.</li>
      <li>You are responsible for your wallet, your keys and the network fees you pay. We will never ask for your private key or seed phrase.</li>
      <li>Check the address, amount and network before you approve any transaction.</li>
    </ul>

    <h2>8. Public records and provenance information</h2>
    <p>Information we show from public records, including records of the U.S. National Archives and Records Administration (NARA), is for general information. We are not a government agency, and referring to public records does not mean any agency endorses us or our products.</p>

    <h2>9. No financial advice</h2>
    <p>Nothing in the Service is investment, financial, tax or legal advice. In-app balances and digital items are not investments, and we make no promise that they will have any value in the future. Any market prices shown in the Service are for general information and may not reflect the price at which you can buy or sell anything.</p>

    <h2>10. Acceptable use</h2>
    <p>Do not misuse the Service. That includes attempting to cheat the tap-to-earn limits, interfering with our systems or other users, using bots or scripts to claim rewards, breaking the law, or infringing anyone&rsquo;s rights.</p>

    <h2>11. Third-party services</h2>
    <p>The Service relies on third parties such as Stripe (payments), our print and fulfillment partner, Farcaster, wallet providers, the Base network, Google and our hosting providers. Their terms and privacy practices apply to their services, and we are not responsible for them.</p>

    <h2>12. Our content</h2>
    <p>The Service, its designs and its content belong to us or our licensors. You may use them for your own personal, non-commercial use of the Service, but may not copy or resell them without our written permission.</p>

    <h2>13. Disclaimers</h2>
    <p>To the extent the law allows, the Service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind. Nothing in these Terms limits any rights you have under consumer protection law that cannot be waived.</p>

    <h2>14. Limitation of liability</h2>
    <p>To the extent the law allows, we are not liable for indirect, incidental or consequential damages, or for losses caused by blockchain network problems, wallet errors or third-party services. Our total liability for any claim is limited to the amount you paid us in the 12 months before the claim arose. Nothing here limits liability that cannot be limited by law.</p>

    <h2>15. Changes to these Terms</h2>
    <p>We may update these Terms. The date at the top shows when they last changed. If you keep using the Service after a change, you accept the updated Terms. Changes do not affect orders you already placed.</p>

    <h2>16. Governing law and contact</h2>
    <p>These Terms are governed by the laws of the State of {STATE}, without regard to conflict-of-law rules. Questions? Email <a href="mailto:{EMAIL}">{EMAIL}</a> or write to {BIZ}, {ADDR}.</p>
"""

PRIVACY = f"""
    <h1>Privacy Policy</h1>
    <p><strong>Last updated:</strong> {DATE}</p>
    <p><strong>{BIZ}</strong> (&ldquo;we&rdquo;, &ldquo;us&rdquo;) operates {BRANDX}. This policy explains what information we collect, why, and the choices you have.</p>

    <h2>1. Information we collect</h2>
    <ul>
      <li><strong>Wallet and social identifiers:</strong> your public wallet address and, if you use the Farcaster Mini App, your Farcaster ID (FID) and username.</li>
      <li><strong>App activity:</strong> tap counts, in-app balances, rewards and puzzle activity tied to your FID or wallet address.</li>
      <li><strong>Notification details:</strong> if you turn on notifications, the notification token Farcaster gives us, so we can send them.</li>
      <li><strong>Orders:</strong> when you check out, Stripe collects your payment details, and we receive your name, email, shipping address and order details. We never see your full card number.</li>
      <li><strong>Usage and device data:</strong> pages viewed, approximate location from your IP address, browser and device type, and error information, collected by our analytics and hosting tools.</li>
    </ul>
    <p>We do not collect or store private keys or seed phrases.</p>

    <h2>2. How we use it</h2>
    <ul>
      <li>To run the Service, track your in-app progress and process rewards.</li>
      <li>To take payments, fulfill and ship orders, and provide customer support.</li>
      <li>To send notifications you have asked for and respond to your messages.</li>
      <li>To keep the Service secure, prevent abuse and fix problems.</li>
      <li>To understand how the Service is used and improve it.</li>
      <li>To meet legal, tax and accounting obligations.</li>
    </ul>

    <h2>3. Who we share it with</h2>
    <p>We share information only with service providers that help us run the Service, and only what they need:</p>
    <ul>
      <li><strong>Stripe</strong> for payments.</li>
      <li><strong>Our print and fulfillment partner</strong>, which receives your name, shipping address and order details to make and ship merchandise.</li>
      <li><strong>Google</strong> (Firebase hosting, our database and Google Analytics) and <strong>our server host</strong>.</li>
      <li><strong>PostHog</strong> for product analytics and session replay.</li>
      <li><strong>Farcaster and your wallet provider</strong>, when you use them with the Service.</li>
    </ul>
    <p>We do not sell or rent your personal information. We may also disclose information when the law requires it or to protect our rights and users.</p>

    <h2>4. Analytics, session replay and similar technologies</h2>
    <p>We use Google Analytics, which loads after you interact with the page, with Google advertising signals and ad personalization turned off. We also use PostHog, including session replay, which records how you use the site. We configure replay to mask text and form inputs. To limit tracking, you can use your browser&rsquo;s privacy settings, block these scripts, or email us to ask about your options.</p>

    <h2>5. Blockchain data</h2>
    <p>Transactions on Base Mainnet are public and permanent. We cannot edit or delete information recorded on a blockchain, and anyone can see your wallet address and its activity there.</p>

    <h2>6. How long we keep information</h2>
    <p>We keep order and payment records as long as needed for tax, accounting and dispute purposes. We keep app activity until you ask us to delete it or the Service ends. We then delete or de-identify it, unless the law requires us to keep it.</p>

    <h2>7. Your choices</h2>
    <p>You can email us at <a href="mailto:{EMAIL}">{EMAIL}</a> to ask what information we hold about you, to correct it, to delete it, or to stop notifications. We aim to respond within 30 days. We may need to confirm it is really you, and we cannot delete records we must keep by law or information on a blockchain.</p>

    <h2>8. Security</h2>
    <p>We use reasonable safeguards, including encrypted connections (HTTPS) and a payment processor that handles card data for us. No system is perfectly secure, so we cannot guarantee absolute security.</p>

    <h2>9. Children</h2>
    <p>The Service is not meant for anyone under 18, and we do not knowingly collect information from children. If you believe a child has given us information, contact us and we will delete it.</p>

    <h2>10. Where information is processed</h2>
    <p>We are based in the United States, and our providers may process information in the United States and other countries.</p>

    <h2>11. Changes and contact</h2>
    <p>If we change this policy, we will update the date at the top. Questions? Email <a href="mailto:{EMAIL}">{EMAIL}</a> or write to {BIZ}, {ADDR}.</p>
"""

if CHANGE_OF_MIND_RETURNS:
    COM = f"""<p><strong>Change of mind or wrong size:</strong> You may return unworn, unused items in their original condition within {DAYS} days of delivery. You pay the return shipping for these returns. Please contact us first for return instructions. We refund the item price once we receive and inspect the item.</p>"""
else:
    COM = """<p><strong>Change of mind or wrong size:</strong> Because every item is made to order for you, we cannot accept returns or exchanges when you simply change your mind or order the wrong size or color. Please check the size information on the product page before you order.</p>"""

REFUND = f"""
    <h1>Refund &amp; Returns Policy</h1>
    <p><strong>Last updated:</strong> {DATE}</p>
    <p>This policy covers purchases from {BIZ}. How to reach us: <a href="mailto:{EMAIL}">{EMAIL}</a>{PHONE_LINE}. We reply within {E(RESPONSE_TIME)}.</p>

    <h2>1. Merchandise</h2>
    <p><strong>Damaged, defective, misprinted or wrong item:</strong> If your order arrives damaged, defective, misprinted or not what you ordered, email us within {DAYS} days of delivery with your order number and a photo of the problem. You can choose a free replacement or a full refund. We pay all shipping costs for these cases, and you do not need to send the item back unless we ask you to.</p>
    {COM}
    <p><strong>Cancelling or changing an order:</strong> Orders go to production quickly. Contact us as soon as possible. We can cancel or change an order only if it has not yet been sent to production.</p>
    <p><strong>Lost packages:</strong> If your tracking shows no movement or shows delivery but you did not receive the package, contact us within {DAYS} days of the expected delivery date. We will investigate with the carrier and either reship your order or refund you.</p>

    <h2>2. Gold item</h2>
    <p>{E(BULLION_REFUND_TEXT)}</p>

    <h2>3. Digital pass and on-chain payments</h2>
    <p>Blockchain transactions cannot be reversed once they are confirmed, so on-chain payments for the digital pass are generally non-refundable. If you were charged but did not receive access, or you were charged twice, contact us within {DAYS} days. We will restore your access or refund the amount you paid.</p>

    <h2>4. How refunds work</h2>
    <ul>
      <li>Refunds go back to your original payment method. Card refunds are issued through Stripe.</li>
      <li>We issue approved refunds within {int(REFUND_ISSUE_DAYS)} business days. Your bank or card issuer may take additional days to show the credit.</li>
      <li>There is <strong>no restocking fee</strong>.</li>
      <li>If we made the mistake, we also refund the shipping you paid.</li>
    </ul>

    <h2>5. How to ask for a refund or replacement</h2>
    <p>Email <a href="mailto:{EMAIL}">{EMAIL}</a> with your order number, the email you used to order and a short description or photo. Please contact us before filing a chargeback so we can fix the problem quickly.</p>
"""

SHIPPING = f"""
    <h1>Shipping Policy</h1>
    <p><strong>Last updated:</strong> {DATE}</p>

    <h2>1. Who ships your order</h2>
    <p>Merchandise is made to order and shipped by our third-party fulfillment partner. The gold item is handled as described in our <a href="/terms.html">Terms of Service</a>. Digital passes are delivered electronically and nothing is shipped.</p>

    <h2>2. Where we ship</h2>
    <p>We ship to {E(SHIP_COUNTRIES)}.</p>

    <h2>3. Shipping cost</h2>
    <p>{E(SHIP_COST_TEXT)} The total, including any taxes, is shown at checkout before you pay.</p>

    <h2>4. How long it takes</h2>
    <ul>
      <li><strong>Production:</strong> {E(PRODUCTION_TIME)}</li>
      <li><strong>Delivery after production:</strong> {E(DELIVERY_TIME)}</li>
    </ul>
    <p>These are estimates, not guarantees. Busy seasons, weather and carrier delays can add time. Large orders may ship in more than one package.</p>

    <h2>5. Tracking</h2>
    <p>We email a tracking link when your order ships, to the address you gave at checkout.</p>

    <h2>6. Address accuracy and duties</h2>
    <p>Please check your shipping address carefully. We cannot change it once an order is in production, and packages returned because of an incorrect address may need to be reshipped at your cost. If a package crosses a border, import duties and taxes may be charged by the destination country and are the recipient&rsquo;s responsibility unless shown at checkout.</p>

    <h2>7. Problems with delivery</h2>
    <p>If your order is late, lost or arrives damaged, see our <a href="/refund.html">Refund &amp; Returns Policy</a> or email <a href="mailto:{EMAIL}">{EMAIL}</a>.</p>
"""

CONTACT = f"""
    <h1>Contact Us</h1>
    <p><strong>{BIZ}</strong><br>{ADDR}<br>Email: <a href="mailto:{EMAIL}">{EMAIL}</a>{PHONE_LINE}</p>
    <p>We reply to questions about orders, refunds, shipping and privacy within {E(RESPONSE_TIME)}. Please include your order number if you have one.</p>
    <p>Helpful links: <a href="/shipping.html">Shipping</a> &bull; <a href="/refund.html">Refund &amp; Returns</a> &bull; <a href="/terms.html">Terms</a> &bull; <a href="/privacy.html">Privacy</a></p>
"""

PAGES = {
    "terms.html": ("Terms of Service", TERMS),
    "privacy.html": ("Privacy Policy", PRIVACY),
    "refund.html": ("Refund and Returns Policy", REFUND),
    "shipping.html": ("Shipping Policy", SHIPPING),
    "contact.html": ("Contact", CONTACT),
}

PUB = pathlib.Path("public")
PUB.mkdir(exist_ok=True)
for name, (title, body) in PAGES.items():
    path = PUB / name
    bak = PUB / (name + ".bak")
    if path.exists() and not bak.exists():
        shutil.copy(path, bak)
    path.write_text(page(title, body), encoding="utf-8")
    print("wrote", path)

# ---- optional: add Shipping and Contact links to the site footer ----
app = pathlib.Path("src/App.jsx")
if app.exists():
    txt = app.read_text(encoding="utf-8")
    old = "              Refund Policy\n            </a>\n"
    link = ('            <span style={{ color: "#334155" }}>&bull;</span>\n'
            '            <a href="/%s.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>\n'
            '              %s\n            </a>\n')
    if "/shipping.html" in txt:
        print("App.jsx footer already has the new links")
    elif old in txt:
        app.write_text(txt.replace(old, old + link % ("shipping", "Shipping") + link % ("contact", "Contact"), 1), encoding="utf-8")
        print("added Shipping and Contact links to src/App.jsx footer")
    else:
        print("could not find the footer in src/App.jsx; add the links by hand")

# ---- optional: add policy links to the generated product pages ----
gen = pathlib.Path("generate_pages.py")
if gen.exists():
    g = gen.read_text(encoding="utf-8")
    anchor = '<a class="buy" href="{BUY_URL}">Buy now</a>'
    foot = ('<p style="margin-top:2rem;font-size:.9rem"><a href="/shipping.html">Shipping</a> &middot; '
            '<a href="/refund.html">Refunds &amp; returns</a> &middot; <a href="/terms.html">Terms</a> &middot; '
            '<a href="/privacy.html">Privacy</a> &middot; <a href="/contact.html">Contact</a></p>')
    if "/shipping.html" in g:
        print("generate_pages.py already links the policies")
    elif anchor in g:
        gen.write_text(g.replace(anchor, anchor + "\n" + foot, 1), encoding="utf-8")
        print("added policy links to generate_pages.py (run it again to rebuild product pages)")
    else:
        print("could not find the Buy button in generate_pages.py; add the links by hand")

print("Done. Review each page in public/ before deploying.")
