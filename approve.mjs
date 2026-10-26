import { NeynarAPIClient } from "@neynar/nodejs-sdk";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const signerUuid = process.env.FARCASTER_SIGNER_UUID || "47fd4a09-c015-47a8-8f0f-9242a3faed32";

const client = new NeynarAPIClient({ apiKey });

async function checkAndApprove() {
  try {
    console.log(`\nChecking Neynar signer for UUID: ${signerUuid}...`);
    const signer = await client.lookupSigner({ signerUuid });

    console.log("Current Status:", signer.status);

    if (signer.status === "approved") {
      console.log("\n✅ SUCCESS: Signer is ALREADY APPROVED! You are clear to broadcast.");
      return;
    }

    if (signer.signer_approval_url) {
      console.log("\n=======================================================");
      console.log("👉 OPEN THIS WARPCAST APPROVAL LINK ON YOUR PHONE/BROWSER:");
      console.log(signer.signer_approval_url);
      console.log("=======================================================\n");
    } else {
      console.log("\nCreating a new signer with an active approval URL...");
      const newSigner = await client.createSigner();
      console.log(`New Signer UUID: ${newSigner.signer_uuid}`);
      console.log("\n=======================================================");
      console.log("👉 OPEN THIS WARPCAST APPROVAL LINK ON YOUR PHONE/BROWSER:");
      console.log(newSigner.signer_approval_url);
      console.log("=======================================================\n");
    }
  } catch (error) {
    console.error("SDK Execution Error:", error.message || error);
  }
}

checkAndApprove();
