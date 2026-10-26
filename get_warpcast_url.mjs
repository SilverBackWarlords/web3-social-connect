import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";

async function createAndGetUrl() {
  try {
    // 1. Create Signer
    const createRes = await fetch("https://api.neynar.com/v2/farcaster/signer", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      }
    });
    const signerData = await createRes.json();
    const signerUuid = signerData.signer_uuid;
    console.log("\nNew Signer UUID Generated:", signerUuid);

    // 2. Fetch Signed Key Approval Link
    const linkRes = await fetch("https://api.neynar.com/v2/farcaster/signer/signed_key", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ signer_uuid: signerUuid })
    });
    const linkData = await linkRes.json();

    console.log("\n=======================================================");
    if (linkData.signer_approval_url) {
      console.log("👉 OPEN THIS URL IN YOUR BROWSER / PHONE LOGGED INTO WARPCAST:");
      console.log(linkData.signer_approval_url);
    } else {
      console.log("Response Data:", JSON.stringify(linkData, null, 2));
    }
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Error:", err);
  }
}

createAndGetUrl();
