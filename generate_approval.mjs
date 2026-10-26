import dotenv from "dotenv";
import fs from "fs";

dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";

async function main() {
  try {
    console.log("\n1. Creating managed signer via Neynar REST API...");
    const createRes = await fetch("https://api.neynar.com/v2/farcaster/signer", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      }
    });

    const signerData = await createRes.json();
    if (!signerData.signer_uuid) {
      throw new Error(`Failed to create signer: ${JSON.stringify(signerData)}`);
    }

    const signerUuid = signerData.signer_uuid;
    console.log(`New Signer UUID: ${signerUuid}`);

    // Update .env files automatically
    const envFiles = [".env", ".env.development", ".env.production", "./functions/.env"];
    envFiles.forEach(file => {
      if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, "utf8");
        content = content.replace(/FARCASTER_SIGNER_UUID=.*/g, `FARCASTER_SIGNER_UUID="${signerUuid}"`);
        content = content.replace(/VITE_FARCASTER_SIGNER_UUID=.*/g, `VITE_FARCASTER_SIGNER_UUID="${signerUuid}"`);
        fs.writeFileSync(file, content);
      }
    });
    console.log("Updated .env files with new UUID.");

    console.log("\n2. Fetching developer key registration payload...");
    const regRes = await fetch("https://api.neynar.com/v2/farcaster/signer/signed_key", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ signer_uuid: signerUuid })
    });

    const regData = await regRes.json();

    if (regData.signer_approval_url) {
      console.log("\n=================================================================");
      console.log("👉 OPEN THIS WARPCAST APPROVAL LINK IN YOUR BROWSER OR MOBILE:");
      console.log(regData.signer_approval_url);
      console.log("=================================================================\n");
    } else {
      console.log("\nResponse payload:", JSON.stringify(regData, null, 2));
    }

  } catch (error) {
    console.error("\nExecution Error:", error.message || error);
  }
}

main();
