import { IVAT_ABI, ISPOTTER_ABI, ICDP_MANAGER_ABI } from "../../test/abis";
import { MCD_VAT, MCD_SPOTTER, CDP_MANAGER, ILK_ETH_A } from "../../test/addresses";
import { getWallet, log, loadScenario, getActor } from "./actor-utils";

interface IntrospectArgs {
    borrower: string;
    scenario: string;
}

export async function introspectLoan(params: IntrospectArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const wallet = await getWallet(borrower.privateKey);
    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT, wallet);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, MCD_SPOTTER, wallet);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, CDP_MANAGER, wallet);

    const cdpId = borrower.state.cdpId;
    if (!cdpId || cdpId === "TBD") {
        log.info(`--- Loan Introspect: ${borrowerName} ---`);
        log.warn("No active CDP found for this borrower.");
        return;
    }

    // Get CDP Details (Urn and Ilk)
    const urnInfo = await manager.urns(cdpId);
    const ilk = await manager.ilks(cdpId);

    // Get Vault State from VAT
    const { ink, art } = await vat.urns(ilk, urnInfo);
    const { spot, rate, line, dust } = await vat.ilks(ilk);

    // Get Spotter info
    const par = await spotter.par();
    const { mat } = await spotter.ilks(ilk);

    // Calculate Values
    const ethCollateral = ethers.formatEther(ink);
    const daiDebt = (Number(art) * Number(rate)) / 1e45; // ray

    // Price and CR
    const priceRaw = (BigInt(spot) * BigInt(mat)) / BigInt(par);
    const priceFormatted = Number(ethers.formatUnits(priceRaw, 27));
    const collateralValue = Number(ethCollateral) * priceFormatted;
    const cr = daiDebt > 0 ? (collateralValue / daiDebt) * 100 : Infinity;

    const liquidationPrice = (daiDebt * Number(ethers.formatUnits(mat, 27))) / Number(ethCollateral);

    // Ghost Buffer Balance
    let bufferBalance = "0.00";
    if (borrower.state.protectionAddr) {
        const balance = await ethers.provider.getBalance(borrower.state.protectionAddr);
        bufferBalance = ethers.formatEther(balance);
    }

    // Safety Margin Insight: Minimum Safe Buffer
    // To restore to target CR (e.g. 200%) if price hits Liquidation Price
    const targetCR = 2.0; // 200%
    const requiredCollateralAtLiq = (daiDebt * targetCR) / liquidationPrice;
    const minSafeBuffer = Math.max(0, requiredCollateralAtLiq - Number(ethCollateral));

    log.info(`--- Loan Introspect: ${borrowerName} (CDP: ${cdpId}) ---`);
    log.info(`Status: ${borrower.state.isProtected ? "🛡️ PROTECTED" : "⚠️ UNPROTECTED"}`);
    if (borrower.state.protectionAddr) {
        log.info(`Peglock: ${borrower.state.protectionAddr}`);
        log.info(`Buffer: ${Number(bufferBalance).toFixed(4)} ETH`);
    }
    log.info(`Collateral: ${Number(ethCollateral).toFixed(4)} ETH`);
    log.info(`Debt (approx): ${daiDebt.toFixed(2)} DAI`);
    log.info(`--------------------------------`);
    log.info(`Price (ETH/DAI): $${priceFormatted.toFixed(2)}`);
    log.info(`CR: ${cr === Infinity ? "∞" : cr.toFixed(2) + "%"}`);
    log.info(`Liquidation Price: ~$${liquidationPrice.toFixed(2)}`);
    log.info(`Safety: Min Safe Buffer = ${minSafeBuffer.toFixed(4)} ETH`);

    return {
        borrower: borrowerName,
        cdpId,
        isProtected: borrower.state.isProtected,
        ethCollateral,
        daiDebt,
        cr,
        price: priceFormatted,
        liquidationPrice
    };
}
