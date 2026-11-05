import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';
dotenv.config();

if (!getApps().length) {
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
    ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
    : null;

  if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) });
  } else {
    initializeApp();
  }
}

const db = getFirestore();
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://web3-social-connect.web.app';

/**
 * Sends a Farcaster frame push notification to a registered user token endpoint
 */
async function sendFarcasterPushNotification(targetUrl, token, notificationPayload) {
  // Guard against invalid or placeholder test URLs
  if (targetUrl === 'https://api.warpcast.com/v1/notifications') {
    targetUrl = 'https://api.warpcast.com/v1/frame-notifications';
  }

  const response = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      notificationId: `puzzle_${Date.now()}`,
      title: notificationPayload.title,
      body: notificationPayload.body,
      targetUrl: notificationPayload.targetUrl,
      tokens: [token],
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Farcaster push failed [${response.status}]: ${errText}`);
  }

  return response.json();
}

/**
 * Queries all users from Firestore and dispatches the Midday Cipher Notification
 */
export async function broadcastMiddayPuzzleNotification() {
  console.log('📡 [notifications] Fetching registered Farcaster notification tokens...');
  
  const snapshot = await db.collection('farcaster_notifications').get();
  if (snapshot.empty) {
    console.log('⚠️ [notifications] No registered users found in Firestore.');
    return;
  }

  const notificationPayload = {
    title: '🧠 Midday Cipher is Live!',
    body: "Solve today's Web3 riddle in Sovereign Corridor 3D for +50.00 Sovereign Gold!",
    targetUrl: `${FRONTEND_URL}/game`,
  };

  const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
  let successCount = 0;
  let failCount = 0;

  for (const doc of snapshot.docs) {
    const user = doc.data();
    if (!user.token || !user.url) continue;

    // Validate token matches required UUID v4 format to prevent API schema rejections
    if (!uuidRegex.test(user.token)) {
      console.warn(`⚠️ [notifications] Skipping FID ${user.fid}: Stored token is not a valid UUID v4 (${user.token})`);
      failCount++;
      continue;
    }

    try {
      await sendFarcasterPushNotification(user.url, user.token, notificationPayload);
      console.log(`✅ Push notification sent to FID: ${user.fid}`);
      successCount++;
    } catch (err) {
      console.error(`❌ Push notification failed for FID ${user.fid}:`, err.message);
      failCount++;
    }
  }

  console.log(`\n🎉 Notification dispatch complete! Successes: ${successCount}, Failures: ${failCount}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  broadcastMiddayPuzzleNotification();
}
