const API_BASE = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : 'https://web3-social-connect.onrender.com';

// Shared helper for the Stripe checkout endpoint.
async function postCheckout(payload) {
  const res = await fetch(`${API_BASE}/api/create-checkout-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const contentType = res.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error(`Server returned non-JSON response (${res.status}). Check backend status.`);
  }

  const data = await res.json();
  return { res, data };
}

export const Web3Backend = {
  async checkHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      return await res.json();
    } catch (err) {
      return { status: 'offline', error: err.message };
    }
  },

  async getUserData(identifier) {
    try {
      const res = await fetch(`${API_BASE}/api/user/${identifier}`);
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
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

  // Gold gram ($75.00 = 7500) and Micro Mint ($0.75 = 75): custom-amount path.
  async createGoldCheckout(itemName = 'Certified Pure Physical Gold Bullion (1 Gram)', amountInCents = 7500, walletAddress = null) {
    const { data } = await postCheckout({ itemName, amountInCents, walletAddress });
    if (data.url) {
      window.location.href = data.url;
    }
    return data;
  },

  // Sentinel Init ($25), Digital Blueprint ($49), Fleet Node ($100): Stripe price IDs.
  async createProductCheckout(productKey, walletAddress) {
    const { res, data } = await postCheckout({ productKey, walletAddress });
    if (!res.ok || !data.url) {
      throw new Error(data.error || `Checkout failed (${res.status})`);
    }
    window.location.href = data.url;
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
