import { NeynarAPIClient } from "@neynar/nodejs-sdk";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const signerUuid = process.env.FARCASTER_SIGNER_UUID || "f686b871-11de-43e9-adc0-adcc26ff7b86";

const client = new NeynarAPIClient({ apiKey });

async function getLink() {
  try {
    const signedKey = await client.registerSignedKey({
      signerUuid: signerUuid
    });
    
    console.log("\n=======================================================");
    console.log("👉 OPEN THIS WARPCAST APPROVAL LINK ON YOUR PHONE/BROWSER:");
    console.log(signedKey.signer_approval_url);
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Error:", err.message || err);
  }
}

getLink();
