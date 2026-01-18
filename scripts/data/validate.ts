import { ethers } from "hardhat";
import { getDb } from "./db";
import {
    CDP_MANAGER,
    MCD_VAT,
} from "../../test/addresses";
import {
    ICDP_MANAGER_ABI,
    IVAT_ABI,
} from "../../test/abis";

export async function validateData() {
    const db = getDb();
    const [signer] = await ethers.getSigners();

    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, signer);
    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT, signer);

    console.log("=== Validating Synced Data Sample ===");

    // Pick 5 random vaults from DB
    const vaults = db.prepare("SELECT * FROM vaults ORDER BY RANDOM() LIMIT 5").all() as any[];

    if (vaults.length === 0) {
        console.log("No vaults found in database to validate. Run sync first.");
        return;
    }

    let successCount = 0;

    for (const v of vaults) {
        process.stdout.write(`Checking Vault ${v.cdp_id}... `);

        try {
            const ilk = await manager.ilks(v.cdp_id);
            const urn = await manager.urns(v.cdp_id);

            const { ink, art } = await vat.urns(ilk, urn);
            const { rate } = await vat.ilks(ilk);

            const liveCollateral = Number(ethers.formatEther(ink));
            const liveDebt = (Number(art) * Number(rate)) / 1e45;

            const collDiff = Math.abs(liveCollateral - v.collateral);
            const debtDiff = Math.abs(liveDebt - v.debt);

            // Allow for small rounding/precision differences if sync block was slightly behind
            if (collDiff < 0.0001 && debtDiff < 0.01) {
                console.log("✅ MATCH");
                successCount++;
            } else {
                console.log("❌ MISMATCH!");
                console.log(`   DB:   Coll=${v.collateral.toFixed(4)}, Debt=${v.debt.toFixed(2)}`);
                console.log(`   Live: Coll=${liveCollateral.toFixed(4)}, Debt=${liveDebt.toFixed(2)}`);
            }
        } catch (e: any) {
            console.log(`❌ ERROR: ${e.message}`);
        }
    }

    console.log(`\nValidation complete: ${successCount}/${vaults.length} successful match.`);

    // Validate topups if any
    const topupCount = db.prepare("SELECT COUNT(*) as count FROM topups").get() as any;
    console.log(`Total Topups in DB: ${topupCount.count}`);
}

if (require.main === module) {
    validateData().catch(console.error);
}
