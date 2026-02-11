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
    ghostBuffer?: string; // Address of deployed GhostBuffer
    actor?: string;
    scenario: string;
}

export async function deployProtection(params: DeployProtectionArgs) {
    const { ethers } = require("hardhat");
    const { borrower: borrowerName, ghostBuffer: ghostBufferAddr, actor: botName, scenario: scenarioPath } = params;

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
        ghostBufferAddr
    );
    await protection.waitForDeployment();
    const protectionAddr = await protection.getAddress();

    log.success(`ProtectionContract deployed at: ${protectionAddr} by bot ${botName || "default"}`);

    updateScenarioActor(scenarioPath, borrowerName, (actor) => {
        actor.state.protectionAddr = protectionAddr;
        actor.state.ghostBufferAddr = ghostBufferAddr;
    });

    return {
        protectionAddr,
        actor: botName || "default",
        borrower: borrowerName,
        cdpId,
        ghostBufferAddr,
        txHash: protection.deploymentTransaction()?.hash
    };
}

interface CheckCrArgs {
    borrower: string;
    scenario: string;
}

export async function checkHealth(params: CheckCrArgs) {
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
        "function getHealthFactor() view returns (uint256)",
        "function RISK_FLOOR() view returns (uint256)",
        "function TARGET_HF() view returns (uint256)",
        "function EFFICIENCY_CEILING() view returns (uint256)",
        "function getCurrentPrice() view returns (uint256)"
    ], protectionAddr);

    const hf = await protection.getHealthFactor();
    const riskFloor = await protection.RISK_FLOOR();
    const targetHF = await protection.TARGET_HF();
    const ceiling = await protection.EFFICIENCY_CEILING();
    const priceRay = await protection.getCurrentPrice();

    const hfNum = Number(ethers.formatEther(hf));
    const floorNum = Number(ethers.formatEther(riskFloor));
    const targetNum = Number(ethers.formatEther(targetHF));
    const ceilingNum = Number(ethers.formatEther(ceiling));
    const priceFormatted = ethers.formatUnits(priceRay, 27);

    log.info(`--- Dynamic Band Status (${borrowerName}) ---`);
    log.info(`Current Price: $${Number(priceFormatted).toFixed(2)}`);
    log.info(`Current Health Factor: ${hfNum.toFixed(4)}`);
    log.info(`Band: [Floor: ${floorNum}] < (Target: ${targetNum}) < [Ceiling: ${ceilingNum}]`);

    if (hfNum < floorNum) {
        log.info(`⚠️  WARNING: Under-collateralized (In Band Risk Zone)`);
    } else if (hfNum > ceilingNum) {
        log.info(`💎  INFO: Over-collateralized (Efficiency Gain Point)`);
    } else {
        log.success(`Loan is Optimal.`);
    }

    return {
        price: priceFormatted,
        hf: hfNum,
        inRisk: hfNum < floorNum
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
        "function protect() external",
        "event RebalanceExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount)",
        "event Injected(uint256 amount)",
        "event Reclaimed(uint256 amount)"
    ], protectionAddr, wallet);

    const tx = await protection.protect();
    const receipt = await tx.wait();

    let rebalanced = false;
    for (const l of receipt.logs) {
        try {
            const parsed = protection.interface.parseLog(l);
            if (parsed?.name === "RebalanceExecuted") {
                const { hfBefore, hfAfter, amount } = parsed.args;
                log.success(`Rebalance Executed: ${ethers.formatEther(hfBefore)} -> ${ethers.formatEther(hfAfter)}`);
                log.info(`Amount moved: ${ethers.formatEther(amount)} ETH`);
                rebalanced = true;
            } else if (parsed?.name === "Injected") {
                log.info(`>>> INJECTED: ${ethers.formatEther(parsed.args.amount)} ETH into Vault`);
            } else if (parsed?.name === "Reclaimed") {
                log.info(`<<< RECLAIMED: ${ethers.formatEther(parsed.args.amount)} ETH from Vault`);
            }
        } catch (e) { }
    }

    if (!rebalanced) {
        log.info("No rebalance needed at current Health Factor.");
    }

    log.success(`Protection routine completed for ${borrowerName}.`);

    return {
        txHash: tx.hash,
        rebalanced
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
            ghostBuffer: params.ghostBuffer,
            actor: params.actor,
            scenario: params.scenario
        });
    },
    "check-health": async (args: string[]) => {
        const params = parseArgs(args);
        return checkHealth({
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
