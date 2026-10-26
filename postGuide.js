import { publishCryptoMatrixToBlog } from "./bloggerPublisher.js";

async function run() {
  const onboardingContent = `
    <h3 style="color:#fbbf24;">🏆 The Win-Win-Win Ecosystem on Base Layer 2</h3>
    <p>At <strong>RCS DISTRIBUTION AND RETAIL, LLC</strong>, our application operates on an aligned, decentralized model powered by Coinbase's Base L2 network and HTTP 402 protocols:</p>

    <ul>
      <li><strong>Win #1: For Users:</strong> Instant, frictionless micro-transactions, zero setup overhead, daily Tap-to-Earn loyalty rewards, and direct peer-to-peer ownership of sovereign digital assets and physical gold bullion.</li>
      <li><strong>Win #2: For Autonomous AI Agents:</strong> Unlocks sub-cent API payments and automated real-world asset (RWA) data checks using x402 and Model Context Protocol (MCP) without human friction.</li>
      <li><strong>Win #3: For the Ecosystem:</strong> Low Base L2 network fees (~$0.01 per transaction) paired with instant, cryptographic micro-settlement ensure full transparency and trustless execution across global markets.</li>
    </ul>

    <hr style="border:0; border-top:1px solid #334155; margin:20px 0;"/>

    <h3 style="color:#38bdf8;">🎥 Video Guide: Setting Up & Connecting Your Web3 Wallet</h3>
    <p>New to Web3? Watch this official Coinbase tutorial on how to set up your self-custodial wallet for Base L2:</p>

    <div style="text-align: center; margin: 20px 0;">
      <iframe width="100%" height="315" src="https://www.youtube.com/embed/Z1e2jCqS_kE" title="Web3 Wallet Setup Tutorial" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="border-radius:8px; border:1px solid #334155;"></iframe>
    </div>

    <hr style="border:0; border-top:1px solid #334155; margin:20px 0;"/>

    <h3 style="color:#38bdf8;">📲 How to Create & Connect Your Wallet to Base L2</h3>

    <ol>
      <li><strong>Download a Self-Custodial Wallet:</strong> Install the <strong>Coinbase Wallet</strong> extension or <strong>MetaMask</strong> from official app stores or official sites (e.g., <code>coinbase.com/wallet</code> or <code>metamask.io</code>).</li>
      <li><strong>Create a New Wallet:</strong> Click <em>"Create New Wallet"</em>, set a strong local password, and write down your 12-word Secret Recovery Phrase.</li>
      <li><strong>Switch Network to Base L2:</strong> In your wallet dropdown, select <strong>Base</strong> (Base Mainnet). If it is not listed, add the network RPC:
        <ul>
          <li><strong>Network Name:</strong> Base Mainnet</li>
          <li><strong>RPC URL:</strong> <code>https://mainnet.base.org</code></li>
          <li><strong>Chain ID:</strong> <code>8453</code></li>
          <li><strong>Currency Symbol:</strong> <code>ETH</code></li>
        </ul>
      </li>
      <li><strong>Connect to RCS Sovereign Terminal:</strong> Visit <a href="https://web3-social-connect.web.app" style="color:#fbbf24;">web3-social-connect.web.app</a>, click <strong>"Connect Wallet"</strong> at the top right, and approve the read-only connection request.</li>
    </ol>

    <hr style="border:0; border-top:1px solid #334155; margin:20px 0;"/>

    <h3 style="color:#ef4444;">🛡️ Protecting Your Security & Keeping Private Data Private</h3>
    <p>Self-custody grants you complete financial freedom, but it comes with personal security responsibility:</p>

    <ul>
      <li>🔒 <strong>Never Share Your Secret Recovery Phrase or Private Key:</strong> RCS DISTRIBUTION AND RETAIL, LLC, Coinbase, and MetaMask support staff will <strong>NEVER</strong> ask for your 12-word recovery phrase or private keys. Anyone who asks is trying to scam you.</li>
      <li>📝 <strong>Store Your Recovery Phrase Offline:</strong> Write your 12-word phrase on physical paper or stamp it into metal. Never save it in screenshots, email drafts, cloud storage, or plain text files on your device.</li>
      <li>🔍 <strong>Verify URLs Before Signing:</strong> Always bookmark <a href="https://web3-social-connect.web.app" style="color:#fbbf24;">web3-social-connect.web.app</a>. Check the address bar to ensure you are not on a phishing copycat site.</li>
      <li>🚫 <strong>Connecting vs. Token Approvals:</strong> Connecting your wallet simply shares your public wallet address (like an email address). Never approve unlimited token allowances unless you trust the specific smart contract.</li>
    </ul>

    <p style="margin-top:20px;">👉 <strong>Get Started Today:</strong> Connect your wallet to the <a href="https://web3-social-connect.web.app" style="color:#fbbf24;">RCS Sovereign Store Terminal</a> and claim your daily Tap-to-Earn rewards on Base L2!</p>
  `;

  const payload = {
    title: "User Onboarding Guide: How to Connect to Base L2, Win-Win-Win Model, & Ultimate Private Key Security",
    bodyText: onboardingContent
  };

  await publishCryptoMatrixToBlog(payload);
}

run();
