const fs = require("fs");
const path = require("path");
const axios = require("axios");
const recursive = require("recursive-readdir");
const FormData = require("form-data");

// Your verified token string securely loaded inline
const JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySW5mb3JtYXRpb24iOnsiaWQiOiIxYjg5ODY5Zi0yODRiLTRjOTItOTQ2Mi01YTE4YTZkNGZiMzUiLCJlbWFpbCI6Im1yd2FsdGVybWNnaGVlQGdtYWlsLmNvbSIsImVtYWlsX3ZlcmlmaWVkIjp0cnVlLCJwaW5fcG9saWN5Ijp7InJlZ2lvbnMiOlt7ImRlc2lyZWRSZXBsaWNhdGlvbkNvdW50IjoxLCJpZCI6IkZSQTEifSx7ImRlc2lyZWRSZXBsaWNhdGlvbkNvdW50IjoxLCJpZCI6Ik5ZQzEifV0sInZlcnNpb24iOjF9LCJtZmFfZW5hYmxlZCI6ZmFsc2UsInN0YXR1cyI6IkFDVElWRSJ9LCJhdXRoZW50aWNhdGlvblR5cGUiOiJzY29wZWRLZXkiLCJzY29wZWRLZXlLZXkiOiJlMDAzMjkwNGU1MWZiN2M1ZTY2OCIsInNjb3BlZEtleVNlY3JldCI6ImI0ZTZjOWZmZmUyZmJjZWFlNmZkMzYxZWY1ODM5NmY3NmYwM2I1NTk4MTA4YjAzNWFkOGUyZTc2MmUzNTE0NWMiLCJleHAiOjE4MTU0NTI3NjZ9.u-6IG0qzZh2zaHbukk_4R5tkzPZVSSoLsEtuEZfru5w";

const uploadDirectoryToIPFS = async () => {
  console.log("📡 ANALYZING AND SHARDING PRODUCTION DIRECTORY STRUCTURE...");
  const directoryPath = path.join(__dirname, "public");

  try {
    // Recursively scans your entire public compilation map to extract all files
    const files = await recursive(directoryPath);
    let data = new FormData();

    // Map and append each individual file path with correct relative IPFS directory tags
    files.forEach((filePath) => {
      const relativePath = path.relative(directoryPath, filePath);
      data.append("file", fs.createReadStream(filePath), {
        filepath: `public/${relativePath.replace(/\\/g, "/")}`
      });
    });

    // Attach production build catalog metadata tags
    const metadata = JSON.stringify({
      name: "RCS Web3 Sovereign Connect Gateway Production",
      keyvalues: { enterprise_flow: "ACTIVE_MAINNET_NODE" }
    });
    data.append("pinataMetadata", metadata);

    // Force strict modern v1 IPFS CID directory hashes
    const pinataOptions = JSON.stringify({ cidVersion: 1 });
    data.append("pinataOptions", pinataOptions);

    console.log("📡 STREAMING FOLDER DATA OVER UN-THROTTLED REST PIPELINES...");
    
    const response = await axios.post("https://api.pinata.cloud/pinning/pinFileToIPFS", data, {
      maxBodyLength: "infinity",
      headers: {
        'Content-Type': `multipart/form-data; boundary=${data._boundary}`,
        Authorization: `Bearer ${JWT}`
      }
    });

    console.log("==========================================================================");
    console.log("👑 IPFS DECENTRALIZED DEPLOYMENT SUCCESS: Your Front-End is Immutable!");
    console.log("==========================================================================");
    console.log(`📊 Cryptographic Content Identifier Hash (CID): ${response.data.IpfsHash}`);
    console.log(`🌐 Public Mainnet Gateway Node Route Loop Link: https://pinata.cloud{response.data.IpfsHash}`);

  } catch (error) {
    console.error("❌ Deployment Upload Mismatch Error:", error.response ? error.response.data : error.message);
  }
};

uploadDirectoryToIPFS();
