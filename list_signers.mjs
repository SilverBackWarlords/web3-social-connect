import dotenv from "dotenv";
dotenv.config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";

async function listSigners() {
  try {
    const res = await fetch("https://api.neynar.com/v2/farcaster/signer", {
      headers: { "x-api-key": apiKey }
    });
    const data = await res.json();
    console.log("\n=======================================================");
    console.log("ALL SIGNERS FOR YOUR ACCOUNT:");
    console.log(JSON.stringify(data, null, 2));
    console.log("=======================================================\n");
  } catch (err) {
    console.error("Error:", err);
  }
}

listSigners();
