require('dotenv').config();
const { EAS, SchemaEncoder } = require("@ethereum-attestation-service/eas-sdk");
const { ethers } = require("ethers");

// Base Mainnet EAS Deployment Address
const EAS_CONTRACT_ADDRESS = "0x4200000000000000000000000000000000000021";
const NARA_API_KEY = process.env.NARA_API_KEY;
const RPC_URL = process.env.BASE_RPC_URL || "https://mainnet.base.org";

/**
 * Fetch historical Indigenous / Sovereign records from NARA Catalog API
 */
async function queryNARAArchive(searchTerm) {
  const url = `https://catalog.archives.gov/api/v2/records/search?q=${encodeURIComponent(searchTerm)}&limit=5`;
  
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': NARA_API_KEY
    }
  });

  if (!response.ok) {
    throw new Error(`NARA API Error: ${response.statusText}`);
  }

  const data = await response.json();
  return data.opaResponse?.results?.result || [];
}

/**
 * Create an On-Chain EAS Attestation for a Verified Sovereign/Ancestral Record
 */
async function createSovereignAttestation(privateKey, recipientAddress, recordId, schemaUid) {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const signer = new ethers.Wallet(privateKey, provider);

  const eas = new EAS(EAS_CONTRACT_ADDRESS);
  eas.connect(signer);

  // Initialize Schema Encoder (Example: Record ID, Sovereign Node, Verification Flag)
  const schemaEncoder = new SchemaEncoder("string recordId, bool verifiedSovereign");
  const encodedData = schemaEncoder.encodeData([
    { name: "recordId", value: recordId, type: "string" },
    { name: "verifiedSovereign", value: true, type: "bool" }
  ]);

  const tx = await eas.attest({
    schema: schemaUid,
    data: {
      recipient: recipientAddress,
      expirationTime: 0n, // No expiration
      revocable: false,
      data: encodedData,
    },
  });

  const newAttestationUID = await tx.wait();
  console.log("✅ EAS Attestation Created On-Chain! UID:", newAttestationUID);
  return newAttestationUID;
}

module.exports = { queryNARAArchive, createSovereignAttestation };
