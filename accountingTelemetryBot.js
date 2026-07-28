import fs from 'fs';
import Client from 'ssh2-sftp-client';
import dotenv from 'dotenv';

dotenv.config();

// CONFIGURATION MATRIX: Dynamically reads your specialized merchant endpoints and ports from .env
const SFTP_HOST = process.env.GA4_SFTP_HOST || '://google.com';
const SFTP_PORT = parseInt(process.env.GA4_SFTP_PORT || '19321', 10);
const SFTP_USER = process.env.GA4_SFTP_USERNAME;
const SFTP_PASS = process.env.GA4_SFTP_PASSWORD;
const MERCHANT_ID = process.env.MERCHANT_CENTER_ID || '679454258';

/**
 * PHASE 1: Generate Clean, Standardized Telemetry Data Layouts
 */
function generateAutomatedCsvPayload() {
  console.log(`████████████████████████████████████████████████████████████`);
  console.log(`📊 CORPORATE NODE LEDGER: Indexing RCS Merchant ID: ${MERCHANT_ID}`);
  
  const headers = "client_id,user_property_node_tier,user_property_rwa_status\n";
  const rows = [
    "60724,Detroit Command,VERIFIED_HOLDER",
    "92000147.3000005,Detroit Command,VERIFIED_HOLDER",
    "17800tt0009,Blueprint,PENDING_NOTARY"
  ].join("\n");

  const fullCsvContent = headers + rows;
  fs.writeFileSync('ga4_automated_user_import.csv', fullCsvContent, 'utf-8');
  console.log("✅ Local data matrix file generated successfully: ga4_automated_user_import.csv");
}

/**
 * PHASE 2: Connect and Handshake with Google Partner Upload Server Network
 */
async function uploadViaSecureTunnel() {
  const sftp = new Client();
  
  if (!SFTP_USER || !SFTP_PASS) {
    console.error("❌ CRITICAL AUTH ERROR: SFTP credentials missing from your .env file.");
    return;
  }

  console.log(`📡 Connecting to Google Partner Network: sftp://${SFTP_HOST}:${SFTP_PORT}...`);
  
  try {
    await sftp.connect({
      host: SFTP_HOST,
      port: SFTP_PORT, // Natively handles specialized Port 19321 routing constraints
      username: SFTP_USER,
      password: SFTP_PASS
    });

    console.log("🔓 Cryptographic credentials accepted. Secure merchant tunnel opened.");
    
    // Transmit file straight to the root merchant feed bucket
    await sftp.put('ga4_automated_user_import.csv', '/ga4_automated_user_import.csv');
    
    console.log("\n👑 GOOGLE MERCHANT PARTNER HANDSHAKE 100% SUCCESSFUL: DATA STREAM LOCKED!\n");
  } catch (err) {
    console.error("❌ SFTP TRANSMISSION EXCEPTION:", err.message);
  } finally {
    await sftp.end();
    console.log(`████████████████████████████████████████████████████████████`);
  }
}

generateAutomatedCsvPayload();
uploadViaSecureTunnel();
