require('dotenv').config();
const { EAS, SchemaEncoder } = require("@ethereum-attestation-service/eas-sdk");
const { ethers } = require("ethers");

// Base Mainnet EAS Deployment Address
const EAS_CONTRACT_ADDRESS = "0x4200000000000000000000000000000000000021";
const RPC_URL = process.env.BASE_RPC_URL || "https://mainnet.base.org";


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

module.exports = { createSovereignAttestation };
