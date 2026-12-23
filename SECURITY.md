# Security Policy

## Reporting a Vulnerability
If you discover a security issue in `web3-social-connect` or `silverbackwarlords.github.io`, please avoid posting details in public issues or logs. Report privately via the repository owner's contact channel.

## Supported Scope
- Production storefront: `https://silverbackwarlords.github.io`
- Backend API: `https://web3-social-connect.onrender.com`
- Base Mainnet contracts & Farcaster Mini App (`FID 3342325`)

## Secret & Credential Hygiene
- Never commit `.env*`, `*.pem`, `*.key`, SFTP passwords, webhook secrets, or API keys.
- Rotate any credential immediately if it is accidentally logged, pasted, or pushed.
- Confirm side-effecting operations (live Blogger posts, Farcaster casts, SFTP feed overwrites, production deploys) before execution.
