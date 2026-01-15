// import { ethers } from "hardhat";
import { getWallet, parseArgs, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";
import {
    MCD_VAT,
    MCD_SPOTTER,
    CDP_MANAGER,
    MCD_JOIN_ETH_A,
    WETH
} from "../../test/addresses";
import { IVAT_ABI, ICDP_MANAGER_ABI } from "../../test/abis";

interface DeployProtectionArgs {
    borrower: string;
    ratio?: string;
    actor?: string;
    scenario: string;
}

export async function deployProtection(params: DeployProtectionArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, ratio: targetRatio = "200", actor: botName, scenario: scenarioPath } = params;

    if (!borrowerName || !scenarioPath) {
        throw new Error("Missing borrower name or scenario path");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const cdpId = borrower.state.cdpId;
    if (!cdpId || cdpId === "TBD") {
        throw new Error(`Borrower ${borrowerName} does not have a valid cdpId in scenario`);
    }

    let botWallet;
    if (botName) {
        const botActor = getActor(scenario, botName);
        if (botActor) {
            botWallet = await getWallet(botActor.privateKey);
            log.info(`Using bot wallet: ${botName} (${botActor.address})`);
        } else {
            log.info(`Bot ${botName} not found in scenario, using default wallet.`);
            botWallet = await getWallet();
        }
    } else {
        botWallet = await getWallet();
    }

    log.info(`Deploying ProtectionContract for borrower ${borrowerName} (CDP: ${cdpId})...`);

    const ProtectionFactory = await ethers.getContractFactory("ProtectionContract", botWallet);
    const protection = await ProtectionFactory.deploy(
        borrower.address,
        MCD_VAT,
        MCD_SPOTTER,
        CDP_MANAGER,
        MCD_JOIN_ETH_A,
        WETH,
        cdpId,
        targetRatio
    );
    await protection.waitForDeployment();
    const protectionAddr = await protection.getAddress();

    log.success(`ProtectionContract deployed at: ${protectionAddr} by bot ${botName || "default"}`);

    updateScenarioActor(scenarioPath, borrowerName, (actor) => {
        actor.state.protectionAddr = protectionAddr;
        actor.state.targetRatio = targetRatio;
    });

    return {
        protectionAddr,
        actor: botName || "default",
        borrower: borrowerName,
        cdpId,
        targetRatio,
        txHash: protection.deploymentTransaction()?.hash
    };
}

interface CheckCrArgs {
    borrower: string;
    scenario: string;
}

export async function checkCr(params: CheckCrArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    if (!borrowerName || !scenarioPath) {
        throw new Error("Missing arguments: borrower, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Borrower ${borrowerName} does not have a protection contract`);

    const protection = await ethers.getContractAt([
        "function vat() view returns (address)",
        "function cdpManager() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function targetCollateralRatio() view returns (uint256)",
        "function getCurrentPrice(bytes32 ilk) view returns (uint256)"
    ], protectionAddr);

    const vatAddr = await protection.vat();
    const managerAddr = await protection.cdpManager();
    const cdpId = await protection.cdpId();
    const targetRatio = await protection.targetCollateralRatio();

    const vat = await ethers.getContractAt(IVAT_ABI, vatAddr);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, managerAddr);

    const ilk = await manager.ilks(cdpId);
    const urn = await manager.urns(cdpId);

    const [ink, art] = await vat.urns(ilk, urn);
    const [, rate] = await vat.ilks(ilk);
    const priceRay = await (protection as any).getCurrentPrice(ilk);

    const totalCollateralValue = BigInt(ink) * BigInt(priceRay);
    const totalDebtValue = BigInt(art) * BigInt(rate);

    let currentCR = 0n;
    if (totalDebtValue > 0n) {
        currentCR = (totalCollateralValue * 100n) / totalDebtValue;
    }

    const priceFormatted = ethers.formatUnits(priceRay, 27);

    log.info(`--- Vault Status (${borrowerName}) ---`);
    log.info(`Current Price: $${Number(priceFormatted).toFixed(2)}`);
    log.info(`Target CR: ${targetRatio}%`);
    log.info(`Current CR: ${currentCR}%`);

    if (currentCR < targetRatio) {
        log.info(`⚠️  WARNING: Vault is below target ratio!`);
    } else {
        log.success(`Vault is healthy.`);
    }

    return {
        price: priceFormatted,
        targetRatio: targetRatio.toString(),
        currentCR: currentCR.toString()
    };
}

interface TopupArgs {
    actor?: string;
    borrower: string;
    scenario: string;
}

export async function topup(params: TopupArgs) {
    const { ethers } = require("hardhat");
    const { actor: botName, borrower: borrowerName, scenario: scenarioPath } = params;

    if (!borrowerName || !scenarioPath) {
        throw new Error("Missing arguments: borrower, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Borrower ${borrowerName} does not have a protection contract`);

    const botActor = botName ? getActor(scenario, botName) : null;
    const wallet = botActor ? await getWallet(botActor.privateKey) : await getWallet();

    log.info(`Bot ${botName || "default"} triggers protection for ${borrowerName}...`);

    const protection = await ethers.getContractAt([
        "function protect() external"
    ], protectionAddr, wallet);

    const tx = await protection.protect();
    await tx.wait();

    log.success(`Top-up transaction successful for ${borrowerName}!`);

    return {
        txHash: tx.hash
    };
}

interface ComputeTopupArgs {
    borrower: string;
    scenario: string;
}

export async function computeTopup(params: ComputeTopupArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, scenario: scenarioPath } = params;

    if (!borrowerName || !scenarioPath) {
        throw new Error("Missing arguments: borrower, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Borrower ${borrowerName} does not have a protection contract`);

    const protection = await ethers.getContractAt([
        "function vat() view returns (address)",
        "function cdpManager() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function targetCollateralRatio() view returns (uint256)",
        "function getCurrentPrice(bytes32 ilk) view returns (uint256)"
    ], protectionAddr);

    const vatAddr = await protection.vat();
    const managerAddr = await protection.cdpManager();
    const cdpId = await protection.cdpId();
    const targetRatio = await (protection as any).targetCollateralRatio();

    const vat = await ethers.getContractAt(IVAT_ABI, vatAddr);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, managerAddr);

    const ilk = await manager.ilks(cdpId);
    const urn = await manager.urns(cdpId);

    const [ink, art] = await vat.urns(ilk, urn);
    const [, rate] = await vat.ilks(ilk);
    const priceRay = await (protection as any).getCurrentPrice(ilk);

    const totalCollateralValue = BigInt(ink) * BigInt(priceRay);
    const totalDebtValue = BigInt(art) * BigInt(rate);

    if (totalDebtValue === 0n) {
        log.info(`Vault for ${borrowerName} has no debt.`);
        return { ethNeeded: "0" };
    }

    const currentCR = (totalCollateralValue * 100n) / totalDebtValue;

    log.info(`--- Top-up Calculation (${borrowerName}) ---`);
    log.info(`Current CR: ${currentCR}%`);
    log.info(`Target CR: ${targetRatio}%`);

    if (currentCR >= BigInt(targetRatio)) {
        const minCollateralValue = (BigInt(targetRatio) * totalDebtValue) / 100n;
        const excessValue = totalCollateralValue - minCollateralValue;
        const ethToFreeWei = excessValue / priceRay;
        const ethToFree = ethers.formatEther(ethToFreeWei);

        log.success("Vault is healthy. No top-up needed.");
        log.info(`Available to withdraw (at ${targetRatio}% CR): ${ethToFree} ETH`);

        return {
            ethNeeded: "0",
            ethToFree
        };
    }

    const neededCollateralValue = (BigInt(targetRatio) * totalDebtValue) / 100n;
    const valueToTopup = neededCollateralValue - totalCollateralValue;

    const ethNeededWei = valueToTopup / priceRay;
    const ethNeeded = ethers.formatEther(ethNeededWei);

    log.info(`⚠️  Vault is UNDER-COLLATERALIZED!`);
    log.info(`ETH needed to reach ${targetRatio}% CR: ${ethNeeded} ETH`);

    return {
        borrower: borrowerName,
        currentCR: currentCR.toString(),
        targetRatio: targetRatio.toString(),
        ethNeeded,
        ethToFree: "0"
    };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "deploy-protection": async (args: string[]) => {
        const params = parseArgs(args);
        return deployProtection({
            borrower: params.borrower,
            ratio: params.ratio,
            actor: params.actor,
            scenario: params.scenario
        });
    },
    "check-cr": async (args: string[]) => {
        const params = parseArgs(args);
        return checkCr({
            borrower: params.borrower,
            scenario: params.scenario
        });
    },
    "topup": async (args: string[]) => {
        const params = parseArgs(args);
        return topup({
            actor: params.actor,
            borrower: params.borrower,
            scenario: params.scenario
        });
    },
    "compute-topup": async (args: string[]) => {
        const params = parseArgs(args);
        return computeTopup({
            borrower: params.borrower,
            scenario: params.scenario
        });
    }
};
