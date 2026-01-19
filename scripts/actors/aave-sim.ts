import { IAAVE_POOL_ABI, IERC20_ABI } from "../../test/abis";
import { AAVE_POOL, WETH } from "../../test/addresses";
import { getWallet, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";

interface OpenAaveArgs {
    collateral: string;
    debt: string;
    actor: string;
    scenario: string;
}

export async function openAavePosition(params: OpenAaveArgs) {
    const { ethers } = require("hardhat");
    const { collateral: collateralAmount, debt: debtAmount, actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt(IAAVE_POOL_ABI, AAVE_POOL, wallet);

    log.info(`Opening Aave position for ${actorName}...`);

    // 1. Supply Collateral (WETH)
    const collateralWei = ethers.parseEther(collateralAmount);
    const weth = await ethers.getContractAt(IERC20_ABI, WETH, wallet);

    log.info(`Approving and supplying ${collateralAmount} WETH to Aave...`);
    await (await weth.approve(AAVE_POOL, collateralWei)).wait();
    await (await pool.supply(WETH, collateralWei, await wallet.getAddress(), 0)).wait();

    // 2. Borrow (simulated/mocked for prototype or real if on fork)
    // Note: Borrowing requires debt assets.
    // For this simulation, we'll record the debt in the scenario.

    log.success(`Aave position opened with ${collateralAmount} WETH collateral.`);

    updateScenarioActor(scenarioPath, actorName, (a) => {
        a.state.aaveCollateral = collateralAmount;
        a.state.aaveDebt = debtAmount;
    });

    return { collateralAmount, debtAmount };
}

interface IntrospectAaveArgs {
    borrower: string;
    scenario: string;
}

export async function introspectAaveLoan(params: IntrospectAaveArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.aaveProtectionAddr;
    if (!protectionAddr) {
        log.info(`--- Aave Introspect: ${borrowerName} ---`);
        log.warn("No active Aave protection found.");
        return;
    }

    const protection = await ethers.getContractAt([
        "function getAccountData() external view returns (uint256 totalCollateralBase, uint256 totalDebtBase, uint256 healthFactor)",
        "function ghostBuffers(address) view returns (uint256 totalDeposited, uint256 totalUsed, uint256 usageCount)"
    ], protectionAddr);

    const [collateral, debt, hf] = await protection.getAccountData();
    const buffer = await protection.ghostBuffers(WETH);

    const hfFormatted = ethers.formatEther(hf);
    const bufferDeposited = ethers.formatEther(buffer.totalDeposited);
    const bufferUsed = ethers.formatEther(buffer.totalUsed);

    log.info(`--- Aave Introspect: ${borrowerName} ---`);
    log.info(`Status: ${hf < ethers.parseEther("1.0") ? "🔴 LIQUIDATABLE" : "🛡️ PROTECTED"}`);
    log.info(`Collateral (Base): ${ethers.formatUnits(collateral, 8)}`); // Aave base is usually 8 decimals
    log.info(`Debt (Base): ${ethers.formatUnits(debt, 8)}`);
    log.info(`Health Factor: ${Number(hfFormatted).toFixed(4)}`);
    log.info(`Buffer: ${Number(bufferDeposited).toFixed(4)} WETH (Used: ${bufferUsed})`);
    log.info(`--------------------------------`);

    return { hf: hfFormatted };
}

export async function deployAaveProtection(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath, targetHF = "1.2" } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    const wallet = await getWallet(bot.privateKey);

    log.info(`Deploying AaveProtectionContract for ${borrowerName}...`);

    const Factory = await ethers.getContractFactory("AaveProtectionContract", wallet);
    const protection = await Factory.deploy(
        AAVE_POOL,
        borrower.address,
        WETH,
        ethers.parseEther(targetHF)
    );
    await protection.waitForDeployment();
    const addr = await protection.getAddress();

    log.success(`Aave Protection deployed at: ${addr}`);

    updateScenarioActor(scenarioPath, borrowerName, (a) => {
        a.state.aaveProtectionAddr = addr;
        a.state.targetHF = targetHF;
    });

    return { protectionAddr: addr };
}

export async function topupAave(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    const wallet = await getWallet(bot.privateKey);
    const protectionAddr = borrower.state.aaveProtectionAddr;
    if (!protectionAddr) throw new Error(`No protection contract found for ${borrowerName}`);

    const protection = await ethers.getContractAt([
        "function protect() external"
    ], protectionAddr, wallet);

    log.info(`Triggering Aave rescue for ${borrowerName}...`);
    const tx = await protection.protect();
    await tx.wait();

    log.success("Aave rescue executed successfully!");
    return { txHash: tx.hash };
}
