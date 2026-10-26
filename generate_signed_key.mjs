import { NeynarAPIClient } from "@neynar/nodejs-sdk";
import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const mnemonic = process.env.FARCASTER_DEVELOPER_MNEMONIC;

if (!mnemonic) {
  console.error("❌ Please set FARCASTER_DEVELOPER_MNEMONIC in your .env file!");
  process.exit(1);
}

const client = new NeynarAPIClient({ apiKey });

async function main() {
  try {
    console.log("Signing key registration via Developer Mnemonic...");
    const signer = await client.createSignerAndRegisterSignedKey({
      farcasterDeveloperMnemonic: mnemonic
    });

    console.log(`\n✅ Created Signer UUID: ${signer.signer_uuid}`);
    console.log("\n=======================================================");
    console.log("👉 OPEN THIS WARPCAST APPROVAL LINK:");
    console.log(signer.signer_approval_url);
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Error:", err.message || err);
  }
}

main();
