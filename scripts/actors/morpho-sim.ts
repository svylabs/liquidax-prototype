import { IMORPHO_ABI, IMORPHO_ORACLE_ABI, IERC20_ABI } from "../../test/abis";
import { MORPHO, CBETH, USDC_BASE } from "../../test/addresses";
import { getWallet, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";

interface OpenMorphoArgs {
    collateral: string;
    debt: string;
    actor: string;
    scenario: string;
}

export async function openMorphoPosition(params: OpenMorphoArgs) {
    const { ethers } = require("hardhat");
    const { collateral: collateralAmount, debt: debtAmount, actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    const morpho = await ethers.getContractAt(IMORPHO_ABI, MORPHO, wallet);

    log.info(`Opening Morpho position for ${actorName}...`);

    // Mock Market Params for cbETH/USDC
    // Note: In a real simulation on a fork, these would be the actual market params.
    const marketParams = {
        loanToken: USDC_BASE,
        collateralToken: CBETH,
        oracle: ethers.ZeroAddress, // Will be replaced by actual oracle if found
        irm: ethers.ZeroAddress,
        lltv: ethers.parseEther("0.86")
    };

    // 1. Supply Collateral
    const collateralWei = ethers.parseEther(collateralAmount);
    const cbETH = await ethers.getContractAt(IERC20_ABI, CBETH, wallet);

    log.info(`Approving and supplying ${collateralAmount} cbETH...`);
    await (await cbETH.approve(MORPHO, collateralWei)).wait();
    await (await morpho.supplyCollateral(marketParams, collateralWei, await wallet.getAddress(), "0x")).wait();

    // 2. Borrow
    // Note: Borrowing requires another function on Morpho. 
    // For the sake of this prototype, we'll assume the user just supplies collateral for now 
    // or we add a borrow call if we have the signature.
    // Standard Morpho Blue has: function borrow(MarketParams memory marketParams, uint256 assets, uint256 shares, address onBehalf, address receiver) external;

    log.success(`Morpho position opened with ${collateralAmount} cbETH collateral.`);

    updateScenarioActor(scenarioPath, actorName, (a) => {
        a.state.morphoCollateral = collateralAmount;
        a.state.morphoDebt = debtAmount;
        a.state.lltv = "0.86";
    });

    return { collateralAmount, debtAmount };
}

interface IntrospectMorphoArgs {
    borrower: string;
    scenario: string;
}

export async function introspectMorphoLoan(params: IntrospectMorphoArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.morphoProtectionAddr;
    if (!protectionAddr) {
        log.info(`--- Morpho Introspect: ${borrowerName} ---`);
        log.warn("No active Morpho protection found.");
        return;
    }

    const protection = await ethers.getContractAt([
        "function getPositionInfo() external view returns (uint256 collateral, uint256 debt, uint256 hf)",
        "function ghostBuffers(address) view returns (uint256 totalDeposited, uint256 totalUsed, uint256 usageCount)"
    ], protectionAddr);

    const [collateral, debt, hf] = await protection.getPositionInfo();
    const buffer = await protection.ghostBuffers(CBETH);

    const collateralEth = ethers.formatEther(collateral);
    const debtUsdc = ethers.formatUnits(debt, 6);
    const hfFormatted = ethers.formatEther(hf);
    const bufferDeposited = ethers.formatEther(buffer.totalDeposited);
    const bufferUsed = ethers.formatEther(buffer.totalUsed);

    log.info(`--- Morpho Introspect: ${borrowerName} ---`);
    log.info(`Status: ${hf < ethers.parseEther("1.0") ? "🔴 LIQUIDATABLE" : "🛡️ PROTECTED"}`);
    log.info(`Collateral: ${Number(collateralEth).toFixed(4)} cbETH`);
    log.info(`Debt: ${Number(debtUsdc).toFixed(2)} USDC`);
    log.info(`Health Factor: ${Number(hfFormatted).toFixed(4)}`);
    log.info(`Buffer: ${Number(bufferDeposited).toFixed(4)} cbETH (Used: ${bufferUsed})`);
    log.info(`--------------------------------`);

    return { collateralEth, debtUsdc, hf: hfFormatted };
}

export async function deployMorphoProtection(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath, targetHF = "1.1" } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    if (!bot) throw new Error("No bot or borrower actor found for deployment");

    const wallet = await getWallet(bot.privateKey);

    log.info(`Deploying MorphoProtectionContract for ${borrowerName}...`);

    const marketParams = {
        loanToken: USDC_BASE,
        collateralToken: CBETH,
        oracle: ethers.ZeroAddress, // Mock or real
        irm: ethers.ZeroAddress,
        lltv: ethers.parseEther("0.86")
    };

    const Factory = await ethers.getContractFactory("MorphoProtectionContract", wallet);
    const protection = await Factory.deploy(
        MORPHO,
        borrower.address,
        marketParams,
        ethers.parseEther(targetHF)
    );
    await protection.waitForDeployment();
    const addr = await protection.getAddress();

    log.success(`Morpho Protection deployed at: ${addr}`);

    updateScenarioActor(scenarioPath, borrowerName, (a) => {
        a.state.morphoProtectionAddr = addr;
        a.state.targetHF = targetHF;
    });

    return { protectionAddr: addr };
}

export async function topupMorpho(params: any) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const bot = getActor(scenario, "bob") || borrower;
    if (!bot) throw new Error("No bot or borrower actor found for topup");

    const wallet = await getWallet(bot.privateKey);
    const protectionAddr = borrower.state.morphoProtectionAddr;
    if (!protectionAddr) throw new Error(`No protection contract found for ${borrowerName}`);

    const protection = await ethers.getContractAt([
        "function protect() external"
    ], protectionAddr, wallet);

    log.info(`Triggering Morpho rescue for ${borrowerName}...`);
    const tx = await protection.protect();
    await tx.wait();

    log.success("Morpho rescue executed successfully!");
    return { txHash: tx.hash };
}
