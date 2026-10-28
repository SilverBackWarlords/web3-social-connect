// API Client for Native Zero-Dependency Backend
const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
  ? 'http://localhost:3000' 
  : ''; // Relative URL for production hosting (Firebase/Render)

export const Web3Backend = {
  async checkHealth() {
    const res = await fetch(`${API_BASE}/health`);
    return res.json();
  },

  async recordTap(fid, walletAddress) {
    const res = await fetch(`${API_BASE}/api/tap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fid, walletAddress })
    });
    return res.json();
  },

  async getSwapQuote(from = 'ETH', to = 'USDC', amount = '1000000000000000') {
    const res = await fetch(`${API_BASE}/api/1inch/quote?from=${from}&to=${to}&amount=${amount}`);
    return res.json();
  },

  async createCheckout(itemName, amountInCents) {
    const res = await fetch(`${API_BASE}/api/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemName, amountInCents })
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url; // Redirect user straight to Stripe checkout
    }
    return data;
  },

  async verifyTransaction(txHash) {
    const res = await fetch(`${API_BASE}/api/verify-tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash })
    });
    return res.json();
  }
};
