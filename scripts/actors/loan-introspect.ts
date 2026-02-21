import { IVAT_ABI, ISPOTTER_ABI, ICDP_MANAGER_ABI, IERC20_ABI } from "../../test/abis";
import { MCD_VAT, MCD_SPOTTER, CDP_MANAGER, ILK_ETH_A, DAI } from "../../test/addresses";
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
    const daiDebtRAD = BigInt(art) * BigInt(rate);
    const daiDebt = Number(ethers.formatUnits(daiDebtRAD, 45));

    // Price and HF
    const priceRay = (BigInt(spot) * BigInt(mat)) / BigInt(par);
    const priceFormatted = Number(ethers.formatUnits(priceRay, 27));

    const totalCollateralValueRAD = BigInt(ink) * BigInt(priceRay);
    const totalDebtValueRAD = BigInt(art) * BigInt(rate);

    let hf = 0n;
    if (totalDebtValueRAD > 0n) {
        // HF = (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27)
        hf = (BigInt(totalCollateralValueRAD) * BigInt(10) ** BigInt(18)) / (BigInt(totalDebtValueRAD) * BigInt(mat) / BigInt(10) ** BigInt(27));
    }
    const hfFormatted = Number(ethers.formatEther(hf));

    const liquidationPrice = (daiDebt * Number(ethers.formatUnits(mat, 27))) / Number(ethCollateral);

    // Ghost Buffer Balance
    let bufferBalance = "0.00";
    let assetSymbol = "DAI";
    if (borrower.state.protectionAddr) {
        const protection = await ethers.getContractAt([
            "function asset() view returns (address)",
            "function totalBuffer() view returns (uint256)",
            "function totalUsed() view returns (uint256)"
        ], borrower.state.protectionAddr);

        const assetAddr = await protection.asset();
        const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);
        const bal = await asset.balanceOf(borrower.state.protectionAddr);
        bufferBalance = ethers.formatEther(bal);

        if (assetAddr.toLowerCase() === DAI.toLowerCase()) assetSymbol = "DAI";
        else assetSymbol = "ASSET";
    }

    log.info(`--- Loan Introspect: ${borrowerName} (CDP: ${cdpId}) ---`);
    log.info(`Status: ${borrower.state.isProtected ? "🛡️ PROTECTED" : "⚠️ UNPROTECTED"}`);
    if (borrower.state.protectionAddr) {
        log.info(`GhostBuffer: ${borrower.state.protectionAddr}`);
        log.info(`Buffer: ${Number(bufferBalance).toFixed(2)} ${assetSymbol}`);
    }
    log.info(`Collateral: ${Number(ethCollateral).toFixed(4)} ETH`);
    log.info(`Debt (approx): ${daiDebt.toFixed(2)} DAI`);
    log.info(`--------------------------------`);
    log.info(`Price (ETH/DAI): $${priceFormatted.toFixed(2)}`);
    log.info(`Health Factor: ${hfFormatted.toFixed(4)}`);
    log.info(`Liquidation Price: ~$${liquidationPrice.toFixed(2)}`);

    return {
        borrower: borrowerName,
        cdpId,
        isProtected: borrower.state.isProtected,
        ethCollateral,
        daiDebt,
        hf: hfFormatted,
        price: priceFormatted,
        liquidationPrice
    };
}
