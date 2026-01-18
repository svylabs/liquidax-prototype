import { ethers } from "hardhat";
import { getDb } from "./db";
import {
    CDP_MANAGER,
    MCD_VAT,
    MCD_SPOTTER,
    MCD_JOIN_ETH_A,
    ILK_ETH_A,
    WETH,
} from "../../test/addresses";
import {
    ICDP_MANAGER_ABI,
    IVAT_ABI,
    ISPOTTER_ABI,
    IERC20_ABI
} from "../../test/abis";

const IJOIN_ABI = [
    "function join(address urn, uint256 wad) external"
];

async function recordTopup(db: any, cdpId: number, urn: string, wad: any, blockNumber: number, txHash: string, manager: any, vat: any, spotter: any) {
    const { ethers } = require("hardhat");
    const topupValue = Number(ethers.formatEther(wad));
    const ilk = await manager.ilks(cdpId);

    console.log(`    Trying to record topup for CDP ${cdpId} at block ${blockNumber}...`);

    // Get state at block
    const { ink, art } = await vat.urns(ilk, urn, { blockTag: blockNumber });
    const { rate, spot } = await vat.ilks(ilk, { blockTag: blockNumber });
    const { mat } = await spotter.ilks(ilk, { blockTag: blockNumber });
    const par = await spotter.par({ blockTag: blockNumber });

    const priceRaw = (BigInt(spot) * BigInt(mat)) / BigInt(par);
    const priceAtTopup = Number(ethers.formatUnits(priceRaw, 27));
    const collateralAtTopup = Number(ethers.formatEther(ink));
    const debtAtTopup = (Number(art) * Number(rate)) / 1e45;

    db.prepare(`
        INSERT OR IGNORE INTO topups (cdp_id, block_number, tx_hash, topup_value, price_at_topup, total_collateral_at_topup, total_debt_at_topup)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(Number(cdpId), blockNumber, txHash, topupValue, priceAtTopup, collateralAtTopup, debtAtTopup);

    console.log(`    ✅ Recorded topup for CDP ${cdpId} (Value: ${topupValue.toFixed(4)} ETH)`);
}

async function findCdpIdForUrn(urn: string, manager: any): Promise<number | null> {
    const cdpi = await manager.cdpi();
    const count = Number(cdpi);
    // Search backwards for efficiency
    const SEARCH_RANGE = 20000; // Increased search range
    console.log(`    Searching backwards from CDP ${count} (Range: ${SEARCH_RANGE})...`);
    for (let i = count; i >= 1; i--) {
        const u = await manager.urns(i);
        if (u.toLowerCase() === urn.toLowerCase()) return i;
        if (count - i > SEARCH_RANGE) break;
    }
    return null;
}

export async function syncData(params: { limit?: number; blocks?: number } = {}) {
    const { limit, blocks } = params;
    const db = getDb();
    const [signer] = await ethers.getSigners();

    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, signer);
    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT, signer);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER, signer);

    const currentBlock = await ethers.provider.getBlockNumber();
    console.log(`Current block: ${currentBlock}`);

    // 1. Sync CDPs
    const cdpi = await manager.cdpi();
    const totalToProcess = limit ? Math.min(Number(cdpi), limit) : Number(cdpi);
    console.log(`Total CDPs: ${cdpi}, Syncing first ${totalToProcess}`);

    const upsertVault = db.prepare(`
        INSERT OR REPLACE INTO vaults (cdp_id, urn, owner, ilk, collateral, debt, token_address, last_sync_block)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const processedIlks = new Set<string>();
    const urnToCdp = new Map<string, number>();

    for (let i = 1; i <= totalToProcess; i++) {
        const ilk = await manager.ilks(i);
        const urn = await manager.urns(i);
        const owner = await manager.owns(i);

        const { ink, art } = await vat.urns(ilk, urn);
        const { rate } = await vat.ilks(ilk);

        const collateral = Number(ethers.formatEther(ink));
        const debt = (Number(art) * Number(rate)) / 1e45;

        let tokenAddress = "unknown";
        if (ilk === ILK_ETH_A) tokenAddress = WETH;

        upsertVault.run(i, urn, owner, ilk, collateral, debt, tokenAddress, currentBlock);
        processedIlks.add(ilk);
        urnToCdp.set(urn.toLowerCase(), i);
    }

    // 2. Sync Prices
    const upsertPrice = db.prepare(`
        INSERT OR REPLACE INTO prices (ilk, price, token_address, last_sync_block)
        VALUES (?, ?, ?, ?)
    `);

    for (const ilk of processedIlks) {
        const { mat } = await spotter.ilks(ilk);
        const par = await spotter.par();
        const { spot } = await vat.ilks(ilk);

        const priceRaw = (BigInt(spot) * BigInt(mat)) / BigInt(par);
        const price = Number(ethers.formatUnits(priceRaw, 27));

        let tokenAddress = "unknown";
        if (ilk === ILK_ETH_A) tokenAddress = WETH;

        upsertPrice.run(ilk, price, tokenAddress, currentBlock);
    }

    // 3. Sync Topups using chunks (Respecting 10-block provider limit)
    const startBlockStr = db.prepare("SELECT value FROM sync_state WHERE key = 'last_scanned_block'").get() as any;

    // 3 years ~ 3 * 365 * 24 * 60 * 5 blocks (assuming 12s block time) = 7,884,000 blocks
    // Let's use a safe 6,000,000 blocks for "past 3 years" or user provided blocks
    const threeYearsBlocks = 6000000;
    const defaultScanRange = blocks || 1000; // Default small for testing

    let startBlock = startBlockStr ? Number(startBlockStr.value) : (currentBlock - defaultScanRange);

    // Apply 3 year limit or user 'blocks' limit
    const minStartBlock = currentBlock - (blocks || threeYearsBlocks);
    if (startBlock < minStartBlock) startBlock = minStartBlock;
    if (startBlock < 0) startBlock = 0;

    console.log(`Scanning for topups (WETH transfers to ETH-A Join) from block ${startBlock} to ${currentBlock}...`);
    console.log(`(Provider limit: 10 blocks per request. Using chunked scanning.)`);

    const CHUNK_SIZE = 10;
    let allLogs: any[] = [];

    for (let from = startBlock; from < currentBlock; from += CHUNK_SIZE) {
        const to = Math.min(from + CHUNK_SIZE - 1, currentBlock);
        console.log(`  Fetching logs: ${from} to ${to}...`);

        try {
            const chunkLogs = await ethers.provider.getLogs({
                address: WETH,
                topics: [
                    ethers.id("Transfer(address,address,uint256)"),
                    null,
                    ethers.zeroPadValue(MCD_JOIN_ETH_A, 32)
                ],
                fromBlock: from,
                toBlock: to
            });
            allLogs = allLogs.concat(chunkLogs);
        } catch (e: any) {
            console.warn(`  Warning: Failed to fetch logs for ${from}-${to}: ${e.message}`);
        }
    }

    console.log(`Found ${allLogs.length} potential topup log entries.`);

    for (const log of allLogs) {
        const txHash = log.transactionHash;
        const blockNumber = log.blockNumber;

        console.log(`  Checking tx ${txHash} at block ${blockNumber}...`);

        // Fetch transaction to decode 'join' call
        const tx = await ethers.provider.getTransaction(txHash);
        if (!tx) continue;

        try {
            const joinIface = new ethers.Interface(IJOIN_ABI);
            let decoded: any = null;
            try {
                decoded = joinIface.parseTransaction({ data: tx.data });
            } catch (e) { }

            if (decoded && decoded.name === "join") {
                const [urn, wad] = decoded.args;
                let cdpId = urnToCdp.get(urn.toLowerCase());

                if (!cdpId) {
                    console.log(`    URN ${urn} not in batch, searching CDPs...`);
                    cdpId = (await findCdpIdForUrn(urn, manager)) || undefined;
                }

                if (cdpId) {
                    await recordTopup(db, cdpId, urn, wad, blockNumber, txHash, manager, vat, spotter);
                } else {
                    console.warn(`    ⚠️  Could not find CDP ID for URN ${urn} in search range.`);
                }
            } else {
                console.log(`    Not a direct 'join' call. Transaction 'to' is ${tx.to}. Data starts with ${tx.data.substring(0, 10)}...`);
                // Search all currently synced vaults for ink increase
                let foundAny = false;
                for (const [urn, cdpId] of urnToCdp.entries()) {
                    const ilk = await manager.ilks(cdpId);
                    const { ink: inkAfter } = await vat.urns(ilk, urn, { blockTag: blockNumber });
                    const { ink: inkBefore } = await vat.urns(ilk, urn, { blockTag: blockNumber - 1 });

                    if (BigInt(inkAfter) > BigInt(inkBefore)) {
                        const diff = BigInt(inkAfter) - BigInt(inkBefore);
                        await recordTopup(db, cdpId, urn, diff, blockNumber, txHash, manager, vat, spotter);
                        break;
                    }
                }
            }
        } catch (e: any) {
            console.error(`  Error processing tx ${txHash}:`, e.message);
        }
    }

    db.prepare("INSERT OR REPLACE INTO sync_state (key, value) VALUES (?, ?)").run("last_scanned_block", currentBlock.toString());
    console.log("Sync complete.");
}

if (require.main === module) {
    syncData().catch(console.error);
}
