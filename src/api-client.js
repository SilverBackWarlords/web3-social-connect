const API_BASE = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : '';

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

  async sendFarcasterNotification(fid, title, body) {
    const res = await fetch(`${API_BASE}/api/farcaster-notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fid, title, body })
    });
    return res.json();
  },

  async createGoldCheckout(itemName = 'Certified Pure Physical Gold Bullion (1 Gram)', amountInCents = 7500) {
    const res = await fetch(`${API_BASE}/api/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemName, amountInCents })
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    }
    return data;
  },

  async getSwapQuote(from = 'ETH', to = 'USDC', amount = '1000000000000000') {
    const res = await fetch(`${API_BASE}/api/1inch/quote?from=${from}&to=${to}&amount=${amount}`);
    return res.json();
  },

  async verifyTx(txHash, expectedAddress) {
    const res = await fetch(`${API_BASE}/api/verify-tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash, expectedAddress })
    });
    return res.json();
  }
};
