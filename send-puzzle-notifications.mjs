import dotenv from 'dotenv';
dotenv.config();

const NOTIFY_ENDPOINT = (
  process.env.NOTIFY_ENDPOINT ||
  'https://web3-social-connect.onrender.com/api/notify'
).trim();
const API_KEY = (process.env.MCP_API_KEY || '').trim();
const PUZZLE_PATH = (process.env.PUZZLE_PATH || '/?open=puzzle').trim();

function buildRunNotificationId() {
  const day = new Date().toISOString().slice(0, 10);
  const custom = (process.env.NOTIFICATION_ID || '').trim();
  return custom || `midday-cipher-${day}`;
}

export async function broadcastMiddayPuzzleNotification() {
  if (!API_KEY) {
    throw new Error('Missing MCP_API_KEY in environment (.env or process env).');
  }

  const notificationId = buildRunNotificationId();
  const basePayload = {
    title: 'Midday Cipher Live',
    body: "Solve today's Web3 riddle in Sovereign Corridor 3D for +50.00 Sovereign Gold!",
    path: PUZZLE_PATH,
    notificationId,
  };

  const targetFidsEnv = (process.env.TARGET_FIDS || '').trim();
  const explicitFids = targetFidsEnv
    ? targetFidsEnv
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
    : null;

  console.log(`📡 [puzzle-notify] Dispatching "${notificationId}" via ${NOTIFY_ENDPOINT}...`);

  let cursor = null;
  let page = 0;
  const totals = {
    requested: 0,
    sent: 0,
    invalidRemoved: 0,
    rateLimited: 0,
    skipped: 0,
    failedBatches: 0,
  };

  do {
    page += 1;
    const body = explicitFids
      ? { ...basePayload, fids: explicitFids }
      : { ...basePayload, all: true, ...(cursor ? { cursor } : {}) };

    const res = await fetch(NOTIFY_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    const rawText = await res.text();
    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      throw new Error(`Non-JSON response [${res.status}]: ${rawText}`);
    }

    if (!res.ok || json.success === false) {
      throw new Error(`Notify endpoint failed [${res.status}]: ${JSON.stringify(json)}`);
    }

    totals.requested += Number(json.requested || 0);
    totals.sent += Number(json.sent || 0);
    totals.invalidRemoved += Number(json.invalidRemoved || 0);
    totals.rateLimited += Number(json.rateLimited || 0);
    totals.skipped += Number(json.skipped || 0);
    totals.failedBatches += Number(json.failedBatches || 0);
    cursor = json.nextCursor || null;

    console.log(
      `✅ [puzzle-notify] Page ${page}: requested=${json.requested ?? 0}, sent=${json.sent ?? 0}, invalidRemoved=${json.invalidRemoved ?? 0}, rateLimited=${json.rateLimited ?? 0}, skipped=${json.skipped ?? 0}`
    );

    if (explicitFids) break;
  } while (cursor);

  console.log('\n🎉 [puzzle-notify] Dispatch summary:', totals);
  return totals;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  broadcastMiddayPuzzleNotification().catch((err) => {
    console.error('❌ [puzzle-notify] Error:', err.message);
    process.exit(1);
  });
}
