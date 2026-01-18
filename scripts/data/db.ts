import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(process.cwd(), "data", "maker_analysis.db");

export function getDb() {
    if (!fs.existsSync(path.dirname(DB_PATH))) {
        fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    }

    const db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");

    // Create tables
    db.exec(`
        CREATE TABLE IF NOT EXISTS vaults (
            cdp_id INTEGER PRIMARY KEY,
            urn TEXT,
            owner TEXT,
            ilk TEXT,
            collateral REAL,
            debt REAL,
            token_address TEXT,
            last_sync_block INTEGER
        );

        CREATE TABLE IF NOT EXISTS prices (
            ilk TEXT PRIMARY KEY,
            price REAL,
            token_address TEXT,
            last_sync_block INTEGER
        );

        CREATE TABLE IF NOT EXISTS topups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cdp_id INTEGER,
            block_number INTEGER,
            tx_hash TEXT,
            topup_value REAL,
            price_at_topup REAL,
            total_collateral_at_topup REAL,
            total_debt_at_topup REAL,
            UNIQUE(cdp_id, block_number, tx_hash)
        );

        CREATE TABLE IF NOT EXISTS sync_state (
            key TEXT PRIMARY KEY,
            value TEXT
        );
    `);

    return db;
}
