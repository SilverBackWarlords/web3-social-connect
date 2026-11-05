import { useEffect, useMemo, useState } from "react";
import sdk from "@farcaster/miniapp-sdk";

const API = import.meta.env.VITE_API_URL || "https://web3-social-connect.onrender.com";

const STANDARD_BY = new Date("2026-12-11T23:59:59-05:00");
const EXPRESS_BY = new Date("2026-12-16T23:59:59-05:00");

const usd = (cents) => `$${(cents / 100).toFixed(2)}`;

function deadlineMessage(now = new Date()) {
  if (now <= STANDARD_BY) return "Order by Dec 11 for standard shipping, or Dec 16 for express, to arrive by Dec 25 (US).";
  if (now <= EXPRESS_BY) return "Standard shipping cutoff has passed. Order by Dec 16 with express to arrive by Dec 25 (US).";
  return "New orders ship after the holiday season.";
}

async function openExternal(url) {
  try {
    if (await sdk.isInMiniApp()) return sdk.actions.openUrl(url);
  } catch (_) {}
  window.location.assign(url);
}

export default function SociallyAcceptableStore() {
  const [products, setProducts] = useState(null);
  const [sizes, setSizes] = useState({});
  const [cart, setCart] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`${API}/api/store/products`)
      .then((r) => r.json())
      .then((list) => {
        setProducts(list);
        setSizes(Object.fromEntries(list.map((p) => [p.id, p.sizes[0]])));
      })
      .catch(() => setError("The store could not load. Please refresh."));
  }, []);

  const total = useMemo(
    () => cart.reduce((sum, it) => sum + it.priceCents * it.qty, 0),
    [cart]
  );

  const add = (p) => {
    const size = sizes[p.id];
    setCart((c) => {
      const hit = c.find((it) => it.id === p.id && it.size === size);
      if (hit) return c.map((it) => (it === hit ? { ...it, qty: Math.min(it.qty + 1, 10) } : it));
      return [...c, { id: p.id, name: p.name, size, qty: 1, priceCents: p.priceCents }];
    });
  };

  const remove = (id, size) => setCart((c) => c.filter((it) => !(it.id === id && it.size === size)));

  const checkout = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch(`${API}/api/store/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart.map(({ id, size, qty }) => ({ id, size, qty })) }),
      });
      const data = await r.json();
      if (!r.ok || !data.url) throw new Error(data.error || "Checkout failed.");
      await openExternal(data.url);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sa">
      <style>{css}</style>

      <p className="sa-banner" role="status">{deadlineMessage()}</p>

      <header className="sa-hero">
        <h2>Socially Acceptable</h2>
        <p>Wear your mindset. Daily self-love, positive affirmations, and intentional style made to order in the US.</p>
      </header>

      {error && <p className="sa-error" role="alert">{error}</p>}
      {!products && !error && <p className="sa-muted">Loading the collection…</p>}

      <div className="sa-grid">
        {products?.map((p) => (
          <article className="sa-card" key={p.id}>
            <div className="sa-img"><img src={p.image} alt={p.name} loading="lazy" width="400" height="400" /></div>
            <h3>{p.name}</h3>
            <p className="sa-muted">{p.blurb}</p>
            <div className="sa-row">
              <strong>{usd(p.priceCents)}</strong>
              {p.sizes.length > 1 && (
                <select
                  aria-label={`Size for ${p.name}`}
                  value={sizes[p.id]}
                  onChange={(e) => setSizes((s) => ({ ...s, [p.id]: e.target.value }))}
                >
                  {p.sizes.map((s) => <option key={s}>{s}</option>)}
                </select>
              )}
              <button onClick={() => add(p)}>Add to cart</button>
            </div>
          </article>
        ))}
      </div>

      {cart.length > 0 && (
        <aside className="sa-cart" aria-label="Your cart">
          <h3>Your cart</h3>
          <ul>
            {cart.map((it) => (
              <li key={it.id + it.size}>
                <span>{it.qty} × {it.name}{it.size !== "ONE" ? ` (${it.size})` : ""}</span>
                <span>{usd(it.priceCents * it.qty)}</span>
                <button className="sa-link" onClick={() => remove(it.id, it.size)}>Remove</button>
              </li>
            ))}
          </ul>
          <p className="sa-muted">Shipping calculated at checkout.</p>
          <button className="sa-pay" onClick={checkout} disabled={busy}>
            {busy ? "Opening checkout…" : `Check out · ${usd(total)}`}
          </button>
        </aside>
      )}
    </section>
  );
}

const css = `
.sa{--ink:#0d1117;--panel:#161b22;--bone:#f0f6fc;--rose:#ec4899;--gold:#f59e0b;--ash:#8b949e;
  background:var(--ink);color:var(--bone);padding:20px;font-family:Inter,system-ui,sans-serif;max-width:960px;margin:0 auto}
.sa-banner{margin:0 0 20px;padding:10px 14px;border:1px solid var(--gold);color:var(--gold);font-size:.9rem}
.sa-hero h2{font-weight:700;font-size:clamp(2.4rem,8vw,3.5rem);margin:0 0 6px;letter-spacing:-0.02em}
.sa-hero p{margin:0 0 28px;color:var(--ash);max-width:48ch;line-height:1.5}
.sa-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px}
.sa-card{background:var(--panel);padding:14px;border-radius:8px}
.sa-card h3{font-size:1.2rem;margin:12px 0 4px}
.sa-img{aspect-ratio:1/1;background:#0d1117;display:grid;place-items:center;overflow:hidden;border-radius:6px}
.sa-img img{width:100%;height:100%;object-fit:cover}
.sa-muted{color:var(--ash);font-size:.9rem;line-height:1.45;margin:0 0 12px}
.sa-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.sa-row strong{margin-right:auto;color:var(--gold)}
.sa select{background:var(--ink);color:var(--bone);border:1px solid var(--ash);padding:8px;border-radius:4px}
.sa button{background:var(--rose);color:#fff;border:0;padding:10px 14px;font:inherit;cursor:pointer;min-height:44px;border-radius:4px;font-weight:600}
.sa button:disabled{opacity:.6;cursor:wait}
.sa button:focus-visible,.sa select:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.sa-cart{margin-top:28px;border-top:1px solid var(--ash);padding-top:16px}
.sa-cart h3{font-size:1.4rem;margin:0 0 10px}
.sa-cart ul{list-style:none;margin:0 0 10px;padding:0}
.sa-cart li{display:grid;grid-template-columns:1fr auto auto;gap:12px;padding:8px 0;border-bottom:1px solid #21262d}
.sa button.sa-link{background:none;color:var(--ash);padding:0 4px;min-height:0;text-decoration:underline}
.sa button.sa-pay{width:100%;margin-top:6px;background:var(--gold);color:var(--ink);font-weight:700}
.sa-error{color:#f87171;margin:0 0 16px}
`;
