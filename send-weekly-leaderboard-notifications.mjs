import dotenv from 'dotenv';
dotenv.config();

const NOTIFY_ENDPOINT = (
  process.env.NOTIFY_ENDPOINT ||
  'https://web3-social-connect.onrender.com/api/notify'
).trim();
const API_KEY = (process.env.MCP_API_KEY || '').trim();
const LEADERBOARD_PATH = (process.env.LEADERBOARD_PATH || '/?tab=gaming').trim();
const LEADER_HANDLE = (process.env.LEADER_HANDLE || 'sovereign-alpha.eth').trim();
const LEADER_GOLD = (process.env.LEADER_GOLD || '450.00g').trim();

function getIsoWeekKey(date = new Date()) {
  const utcDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
  return `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function buildWeeklyNotificationId() {
  const custom = (process.env.NOTIFICATION_ID || '').trim();
  return custom || `weekly-leaderboard-${getIsoWeekKey()}`;
}

export async function broadcastWeeklyLeaderboardNotification() {
  if (!API_KEY) {
    throw new Error('Missing MCP_API_KEY in environment (.env or process env).');
  }

  const notificationId = buildWeeklyNotificationId();
  const basePayload = {
    title: 'Weekly Fleet Leaderboard',
    body: `#1 ${LEADER_HANDLE} leads with ${LEADER_GOLD}—pulse your fleet & climb the ranks!`,
    path: LEADERBOARD_PATH,
    notificationId,
  };

  const targetFidsEnv = (process.env.TARGET_FIDS || '').trim();
  const explicitFids = targetFidsEnv
    ? targetFidsEnv
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0)
    : null;

  console.log(`🏆 [leaderboard-notify] Dispatching "${notificationId}" via ${NOTIFY_ENDPOINT}...`);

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
      `✅ [leaderboard-notify] Page ${page}: requested=${json.requested ?? 0}, sent=${json.sent ?? 0}, invalidRemoved=${json.invalidRemoved ?? 0}, rateLimited=${json.rateLimited ?? 0}, skipped=${json.skipped ?? 0}`
    );

    if (explicitFids) break;
  } while (cursor);

  console.log('\n🎉 [leaderboard-notify] Dispatch summary:', totals);
  return totals;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  broadcastWeeklyLeaderboardNotification().catch((err) => {
    console.error('❌ [leaderboard-notify] Error:', err.message);
    process.exit(1);
  });
}
