import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { sendEvent } from './sendGaEvent.js';

dotenv.config();

const MODULES_TO_AUDIT = [
  { name: 'Blogger Publisher Bridge', file: './bloggerPublisher.js', requiredEnv: ['BLOGGER_BLOG_ID', 'BLOGGER_CLIENT_ID', 'BLOGGER_CLIENT_SECRET'] },
  { name: 'Coinbase Gold RWA Trader', file: './coinbaseGoldTrader.js', requiredEnv: ['COINBASE_API_KEY'] },
  { name: 'Merchant Product Bot', file: './merchantProductBot.js', requiredEnv: ['MERCHANT_CENTER_ID'] },
  { name: 'Smartphone Telegram Daemon', file: './smartphoneTelegramBot.js', requiredEnv: ['TELEGRAM_BOT_TOKEN'] },
  { name: 'Google Drive Backup Utility', file: './google-drive-backup.js', requiredEnv: [] },
  { name: 'NARA Sovereign Agent Core', file: './nara-agent.js', requiredEnv: [] },
  { name: 'x402 Micropayment Client', file: './x402Client.js', requiredEnv: [] }
];

async function runSystemAudit() {
  console.log("🔍 INITIATING RCS SOVEREIGN SYSTEM HEALTH AUDIT...\n");
  console.log("=".log || "--------------------------------------------------");

  let healthyCount = 0;
  let warningCount = 0;
  const auditResults = [];

  for (const mod of MODULES_TO_AUDIT) {
    let status = "🟢 ONLINE / READY";
    let notes = "File intact & environment verified.";

    // 1. Check if file exists
    if (!fs.existsSync(mod.file)) {
      status = "🔴 MISSING FILE";
      notes = `Target script not found at ${mod.file}`;
      warningCount++;
    } else {
      // 2. Check required environment variables
      const missingEnv = mod.requiredEnv.filter(envKey => !process.env[envKey]);
      if (missingEnv.length > 0) {
        status = "🟡 ENV WARNING";
        notes = `Missing optional/env keys: ${missingEnv.join(', ')}`;
        warningCount++;
      } else {
        healthyCount++;
      }
    }

    console.log(`[${status}] ${mod.name}`);
    console.log(`   └─ Path: ${mod.file}`);
    console.log(`   └─ Status Notes: ${notes}\n`);

    auditResults.push({ module: mod.name, status });
  }

  console.log("=".repeat(50));
  console.log(`📊 AUDIT SUMMARY: ${healthyCount} Healthy | ${warningCount} Warnings/Missing\n`);

  // Transmit telemetry report to Google Analytics
  await sendEvent('system_health_audit', {
    healthy_modules: healthyCount,
    warning_modules: warningCount,
    audit_status: warningCount === 0 ? 'optimal' : 'degraded_minor'
  });

  console.log("✅ Audit telemetry successfully dispatched to Google Analytics stream.");
}

runSystemAudit().catch(err => {
  console.error("❌ Critical Audit Execution Exception:", err.message);
});
