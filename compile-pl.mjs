import fs from 'fs';
import path from 'path';

/**
 * Dispatches an automated push notification via your active Telegram Bot configuration
 */
async function sendTelegramAlert(messageText) {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
        console.warn("⚠️ Telegram credentials not detected in active environment scope.");
        return;
    }

    const url = `https://api.telegram.org/bot${token}/sendMessage`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text: messageText,
                parse_mode: 'HTML'
            })
        });

        const data = await response.json();
        if (!data.ok) {
            console.error("❌ Telegram API Error:", data.description);
        } else {
            console.log("📨 Telegram alert delivered via active smartphone daemon!");
        }
    } catch (error) {
        console.error("❌ Failed to send Telegram notification:", error.message);
    }
}

// Transaction log records representing retail webhooks & settlement streams
const transactionLogs = [
    { timestamp: "2026-11-01T10:15:00Z", type: "REVENUE", sku: "PF-DH-001", amount: 24.99, memo: "Web3 Social Connect Dad Hat" },
    { timestamp: "2026-11-02T14:22:00Z", type: "EXPENSE", sku: "PF-DH-001-COGS", amount: 11.50, memo: "Printful Base Manufacturing Cost" },
    { timestamp: "2026-11-05T09:05:00Z", type: "REVENUE", sku: "CJ-AU-RWA", amount: 100.00, memo: "Physical Gold Tracking Token" },
    { timestamp: "2026-11-05T11:45:00Z", type: "EXPENSE", sku: "CJ-AU-RWA-COGS", amount: 45.00, memo: "CJ Dropshipping Supplier Settlement" }
];

export async function compileProfitAndLoss(logs = transactionLogs, filename = "RCS_Distribution_PL_Statement.csv") {
    let totalRevenue = 0.0;
    let totalExpense = 0.0;

    const headers = ["Date", "Transaction Type", "SKU / Reference", "Description / Memo", "Debit (Expense)", "Credit (Revenue)"];
    const csvRows = [headers.join(",")];

    for (const tx of logs) {
        const dateStr = tx.timestamp.split("T")[0];
        const debit = tx.type === "EXPENSE" ? tx.amount.toFixed(2) : "0.00";
        const credit = tx.type === "REVENUE" ? tx.amount.toFixed(2) : "0.00";

        if (tx.type === "REVENUE") totalRevenue += tx.amount;
        if (tx.type === "EXPENSE") totalExpense += tx.amount;

        const row = [
            dateStr,
            tx.type,
            `"${tx.sku}"`,
            `"${tx.memo}"`,
            debit,
            credit
        ];
        csvRows.push(row.join(","));
    }

    const netProfit = totalRevenue - totalExpense;

    // 70 / 15 / 15 Corporate Waterfall Allocations
    const opsShare = netProfit * 0.70;
    const livingShare = netProfit * 0.15;
    const reserveShare = netProfit * 0.15;

    // Append institutional summary & treasury waterfall rows
    csvRows.push("");
    csvRows.push([ "", "", "", `"TOTAL GROSS REVENUE"`, "0.00", totalRevenue.toFixed(2) ].join(","));
    csvRows.push([ "", "", "", `"TOTAL OPERATING EXPENSES"`, totalExpense.toFixed(2), "0.00" ].join(","));
    csvRows.push([ "", "", "", `"NET OPERATING INCOME (NOI)"`, "0.00", netProfit.toFixed(2) ].join(","));
    csvRows.push("");
    csvRows.push([ "", "", "", `"TREASURY WATERFALL: 70% Ops & Commercial Inventory"`, "0.00", opsShare.toFixed(2) ].join(","));
    csvRows.push([ "", "", "", `"TREASURY WATERFALL: 15% Business & Living Quarters Reserve"`, "0.00", livingShare.toFixed(2) ].join(","));
    csvRows.push([ "", "", "", `"TREASURY WATERFALL: 15% Sovereign Real Estate & RWA Reserve"`, "0.00", reserveShare.toFixed(2) ].join(","));

    const filePath = path.resolve(process.cwd(), filename);
    fs.writeFileSync(filePath, csvRows.join("\n"), 'utf-8');
    console.log(`📊 Financial matrix compiled successfully. Saved to: ${filePath}`);

    // Compose formatted Telegram notification matching your active bot style
    const telegramMessage = 
`📊 <b>RCS Distribution Financial P&L Statement</b>

<b>Gross Revenue:</b> $${totalRevenue.toFixed(2)}
<b>Operating Expenses:</b> $${totalExpense.toFixed(2)}
<b>Net Operating Income (NOI):</b> $${netProfit.toFixed(2)}

🏛️ <b>Treasury Waterfall Allocation (70/15/15):</b>
• <b>70% Ops & Inventory:</b> $${opsShare.toFixed(2)}
• <b>15% Living & Facility Overhead:</b> $${livingShare.toFixed(2)}
• <b>15% Sovereign RWA Reserve:</b> $${reserveShare.toFixed(2)}

📁 <i>Statement compiled to RCS_Distribution_PL_Statement.csv</i>`;

    await sendTelegramAlert(telegramMessage);
}

// Execute compile
compileProfitAndLoss();
