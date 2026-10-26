import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const uuids = [
  "079c19f4-9a91-4534-83ec-4629120fe836",
  "2b422b21-f76e-4ec1-9f42-5555285e9e0b",
  "7379e99c-fa7b-49b3-bc4c-5b12f320418e",
  "f686b871-11de-43e9-adc0-adcc26ff7b86",
  "47fd4a09-c015-47a8-8f0f-9242a3faed32"
];

async function checkAll() {
  console.log("\n==========================================");
  for (const uuid of uuids) {
    try {
      const res = await fetch(`https://api.neynar.com/v2/farcaster/signer?signer_uuid=${uuid}`, {
        headers: { "x-api-key": apiKey }
      });
      const data = await res.json();
      console.log(`UUID: ${uuid} | Status: ${data.status}`);
      if (data.signer_approval_url) {
        console.log(` 👉 Approval URL: ${data.signer_approval_url}`);
      }
    } catch (e) {
      console.log(`UUID: ${uuid} | Error`);
    }
  }
  console.log("==========================================\n");
}

checkAll();
