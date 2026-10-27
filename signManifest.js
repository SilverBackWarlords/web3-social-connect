import { ethers } from "ethers";
import dotenv from "dotenv";
dotenv.config();

const MNEMONIC = process.env.FARCASTER_DEVELOPER_MNEMONIC; 
const domain = "web3-social-connect.web.app";
const fid = 3342325; // Your exact Farcaster FID

async function generateAssociation() {
  if (!MNEMONIC) {
    console.error("❌ FARCASTER_DEVELOPER_MNEMONIC missing from .env");
    return;
  }

  const wallet = ethers.Wallet.fromMnemonic(MNEMONIC.trim());
  console.log(`🔑 Using wallet: ${wallet.address} for FID ${fid}`);

  // 1. Construct proper JFS Header containing your FID and wallet
  const headerObj = {
    fid: fid,
    type: "custody",
    key: wallet.address
  };
  const encodedHeader = Buffer.from(JSON.stringify(headerObj), "utf-8").toString("base64url");

  // 2. Construct Payload
  const payloadObj = {
    domain: domain
  };
  const encodedPayload = Buffer.from(JSON.stringify(payloadObj), "utf-8").toString("base64url");

  // 3. Sign the JFS message format (${header}.${payload})
  const messageToSign = `${encodedHeader}.${encodedPayload}`;
  const signature = await wallet.signMessage(messageToSign);

  console.log("\n✅ COPY THESE INTO YOUR farcaster.json:\n");
  console.log(`"header": "${encodedHeader}",`);
  console.log(`"payload": "${encodedPayload}",`);
  console.log(`"signature": "${signature}"\n`);
}

generateAssociation();
