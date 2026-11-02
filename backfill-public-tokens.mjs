import 'dotenv/config';
import crypto from 'crypto';
import admin from 'firebase-admin';

const BASE_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';

if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.applicationDefault() });
const db = admin.firestore();

const snap = await db.collection('invoices').get();
let updated = 0;

for (const doc of snap.docs) {
  const data = doc.data();
  let token = data.publicToken;
  if (!token) {
    token = crypto.randomBytes(16).toString('hex');
    await doc.ref.update({ publicToken: token });
    updated++;
  }
  console.log(`${data.invoiceId || doc.id}  ->  ${BASE_URL}/invoice?id=${token}`);
}

console.log(`\nDone. ${updated} invoice(s) updated, ${snap.size} total.`);
process.exit(0);
