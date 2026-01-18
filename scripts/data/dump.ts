import { getDb } from "./db";

export function dumpData() {
    const db = getDb();

    console.log("=== 1. Vault Data ===");
    const vaults = db.prepare("SELECT cdp_id, debt, collateral, ilk, token_address FROM vaults").all() as any[];
    console.table(vaults.map(v => ({
        "Vault ID": v.cdp_id,
        "Current Debt (DAI)": v.debt.toFixed(2),
        "Current Collateral": v.collateral.toFixed(4),
        "Token": v.ilk.replace(/\0/g, ""), // Clean ilk name
        "Token Address": v.token_address
    })));

    console.log("\n=== 2. Supported Tokens & Prices ===");
    const prices = db.prepare("SELECT ilk, price, token_address FROM prices").all() as any[];
    console.table(prices.map(p => ({
        "Token": p.ilk.replace(/\0/g, ""),
        "Price (USD)": p.price.toFixed(2),
        "Token Address": p.token_address
    })));

    console.log("\n=== 3. Collateral Topup History ===");
    const topups = db.prepare(`
        SELECT t.*, v.ilk 
        FROM topups t 
        JOIN vaults v ON t.cdp_id = v.cdp_id
        ORDER BY t.block_number DESC
    `).all() as any[];

    console.table(topups.map(t => ({
        "Vault ID": t.cdp_id,
        "Block": t.block_number,
        "Topup Value": t.topup_value.toFixed(4),
        "Price at Topup": t.price_at_topup.toFixed(2),
        "Collateral at Topup": t.total_collateral_at_topup.toFixed(4),
        "Debt at Topup": t.total_debt_at_topup.toFixed(2),
        "Tx Hash": t.tx_hash.substring(0, 10) + "..."
    })));
}

if (require.main === module) {
    dumpData();
}
