import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const signerUuid = process.env.FARCASTER_SIGNER_UUID || "f686b871-11de-43e9-adc0-adcc26ff7b86";

async function fetchSignerDetails() {
  try {
    const res = await fetch(`https://api.neynar.com/v2/farcaster/signer?signer_uuid=${signerUuid}`, {
      headers: { "x-api-key": apiKey }
    });
    const data = await res.json();
    console.log("\n=======================================================");
    console.log("Status:", data.status);
    if (data.signer_approval_url) {
      console.log("👉 WARPCAST APPROVAL LINK:");
      console.log(data.signer_approval_url);
    } else {
      console.log("Full Signer Data:", JSON.stringify(data, null, 2));
    }
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Error:", err);
  }
}

fetchSignerDetails();
