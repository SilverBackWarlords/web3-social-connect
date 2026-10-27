import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const PINATA_JWT = process.env.PINATA_JWT;
if (!PINATA_JWT) {
  console.error("❌ PINATA_JWT missing in .env");
  process.exit(1);
}

async function run() {
  const distPath = path.resolve('./dist');
  const formData = new FormData();

  function addFiles(dir, prefix = '') {
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      const rel = path.join(prefix, file);
      if (fs.statSync(full).isDirectory()) {
        addFiles(full, rel);
      } else {
        formData.append('file', new Blob([fs.readFileSync(full)]), `dist/${rel}`);
      }
    }
  }

  addFiles(distPath);
  formData.append('pinataMetadata', JSON.stringify({ name: 'RCS-Sovereign-Hub-dist' }));

  const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
    method: 'POST',
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
    body: formData
  });

  const data = await res.json();
  console.log("🔥 IPFS CID Result:", data);
}
run();
