import { ICOMET_ABI, IERC20_ABI } from "../../test/abis";
import { COMET_USDC, WETH } from "../../test/addresses";
import { getWallet, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";

interface OpenCompoundArgs {
    collateral: string;
    debt: string;
    actor: string;
    scenario: string;
}

export async function openCompoundPosition(params: OpenCompoundArgs) {
    const { ethers } = require("hardhat");
    const { collateral: collateralAmount, debt: debtAmount, actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    const comet = await ethers.getContractAt(ICOMET_ABI, COMET_USDC, wallet);

    log.info(`Opening Compound III position for ${actorName}...`);

    // 1. Supply Collateral (WETH)
    const collateralWei = ethers.parseEther(collateralAmount);
    const weth = await ethers.getContractAt(IERC20_ABI, WETH, wallet);

    log.info(`Approving and supplying ${collateralAmount} WETH to Compound III...`);
    await (await weth.approve(COMET_USDC, collateralWei)).wait();
    // In Compound III, standard supply is comet.supply(asset, amount)
    // But since we want to be explicit:
    await (await comet.supplyTo(await wallet.getAddress(), WETH, collateralWei)).wait();

    // 2. Borrow (simulated/mocked)
    log.success(`Compound III position opened with ${collateralAmount} WETH collateral.`);

    updateScenarioActor(scenarioPath, actorName, (a) => {
        a.state.compoundCollateral = collateralAmount;
        a.state.compoundDebt = debtAmount;
    });

    return { collateralAmount, debtAmount };
}

interface IntrospectCompoundArgs {
    borrower: string;
    scenario: string;
}

export async function introspectCompoundLoan(params: IntrospectCompoundArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.compoundProtectionAddr;
    if (!protectionAddr) {
        log.info(`--- Compound Introspect: ${borrowerName} ---`);
        log.warn("No active Compound protection found.");
        return;
    }

    const protection = await ethers.getContractAt([
        "function getHealthFactor() external view returns (uint256)",
        "function getPositionValues() external view returns (uint256 collateralValue, uint256 debtValue)",
        "function ghostBuffers(address) view returns (uint256 totalDeposited, uint256 totalUsed, uint256 usageCount)"
    ], protectionAddr);

    const hf = await protection.getHealthFactor();
    const [collateralValue, debtValue] = await protection.getPositionValues();
    const buffer = await protection.ghostBuffers(WETH);

    const hfFormatted = ethers.formatEther(hf);
    const bufferDeposited = ethers.formatEther(buffer.totalDeposited);
    const bufferUsed = ethers.formatEther(buffer.totalUsed);

    log.info(`--- Compound Introspect: ${borrowerName} ---`);
    log.info(`Status: ${hf < ethers.parseEther("1.0") ? "🔴 LIQUIDATABLE" : "🛡️ PROTECTED"}`);
    log.info(`Collateral Value: ${ethers.formatUnits(collateralValue, 8)} USD`);
    log.info(`Debt Value: ${ethers.formatUnits(debtValue, 6)} USDC`);
    log.info(`Health Factor: ${Number(hfFormatted).toFixed(4)}`);
    log.info(`Buffer: ${Number(bufferDeposited).toFixed(4)} WETH (Used: ${bufferUsed})`);
    log.info(`--------------------------------`);

    return { hf: hfFormatted };
}

export async function deployCompoundProtection(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath, targetHF = "1.1" } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    const wallet = await getWallet(bot.privateKey);

    log.info(`Deploying CompoundProtectionContract for ${borrowerName}...`);

    const Factory = await ethers.getContractFactory("CompoundProtectionContract", wallet);
    const protection = await Factory.deploy(
        COMET_USDC,
        borrower.address,
        WETH,
        ethers.parseEther(targetHF)
    );
    await protection.waitForDeployment();
    const addr = await protection.getAddress();

    log.success(`Compound Protection deployed at: ${addr}`);

    updateScenarioActor(scenarioPath, borrowerName, (a) => {
        a.state.compoundProtectionAddr = addr;
        a.state.targetHF = targetHF;
    });

    return { protectionAddr: addr };
}

export async function topupCompound(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    const wallet = await getWallet(bot.privateKey);
    const protectionAddr = borrower.state.compoundProtectionAddr;
    if (!protectionAddr) throw new Error(`No protection contract found for ${borrowerName}`);

    const protection = await ethers.getContractAt([
        "function protect() external"
    ], protectionAddr, wallet);

    log.info(`Triggering Compound rescue for ${borrowerName}...`);
    const tx = await protection.protect();
    await tx.wait();

    log.success("Compound rescue executed successfully!");
    return { txHash: tx.hash };
}
