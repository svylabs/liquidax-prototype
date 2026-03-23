// import { ethers } from "hardhat";
import { getWallet, parseArgs, log, loadScenario, updateScenarioActor, getActor, printDebugLogs } from "./actor-utils";
import {
    MCD_VAT,
    MCD_SPOTTER,
    CDP_MANAGER,
    MCD_JOIN_ETH_A,
    MCD_JOIN_DAI,
    DAI,
    WETH
} from "../../test/addresses";
import { IVAT_ABI, ICDP_MANAGER_ABI, ISPOTTER_ABI } from "../../test/abis";

interface DeployProtectionArgs {
    name: string;
    loan: string;
    ratio?: string;
    actor?: string;
    scenario: string;
    model?: string;
    mechanism?: string;
    strategy?: string;
    duration?: string;
    minBuffer?: string;
    fee?: string;
    pool?: string;
}

export async function deployProtection(params: DeployProtectionArgs) {
    const { ethers } = require("hardhat");
    const {
        name: gbufrName,
        loan: loanName,
        ratio: targetRatio = "1.2",
        actor: botName,
        scenario: scenarioPath,
        model = "Instant",
        mechanism = "RepayDebt",
        strategy = "DynamicBand",
        duration,
        minBuffer: minBufferIn,
        fee: manualFee,
        pool: poolNameArg
    } = params;

    if (!gbufrName || !loanName || !scenarioPath) {
        throw new Error("Missing gbufr name, loan name or scenario path");
    }

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    if (!loan) throw new Error(`Loan '${loanName}' not found in scenario`);

    const borrowerName = loan.owner;
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} (owner of ${loanName}) not found in scenario`);

    const cdpId = loan.cdpId;
    if (!cdpId || cdpId === "TBD") {
        throw new Error(`Loan ${loanName} does not have a valid cdpId in scenario`);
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

    log.info(`Deploying GhostBuffer for borrower ${borrowerName} (CDP: ${cdpId})...`);

    const protectionDuration = duration ? Number(duration) * 86400 : 3600 * 24 * 30;
    const fillDuration = 3600 * 24 * 7;
    const minBuffer = minBufferIn ? ethers.parseEther(minBufferIn) : ethers.parseEther("1000");
    const fundingModel = model === "Instant" ? 1 : 0;
    const mechanismType = mechanism === "CollateralInjection" ? 0 : 1;
    const strategyType = strategy === "OneShot" ? 1 : 0;

    const assetAddr = mechanism === "CollateralInjection" ? WETH : DAI;
    const joinAddr = mechanism === "CollateralInjection" ? MCD_JOIN_ETH_A : MCD_JOIN_DAI;

    const targetHF = ethers.parseUnits(targetRatio, 18);
    const triggerHF = ethers.parseUnits("1.1", 18);

    const ProtectionFactory = await ethers.getContractFactory("MakerProtectionContract", botWallet);

    const protocolTreasury = (scenario.system && scenario.system.treasury) || ethers.ZeroAddress;

    const balance = await ethers.provider.getBalance(botWallet.address);
    log.info(`Deployer: ${botWallet.address}, Balance: ${ethers.formatEther(balance)} ETH`);
    log.info(`Underwriter Pool Name Arg: ${poolNameArg}`);
    const underwriterPoolAddr = poolNameArg ? (scenario.system?.pools?.[poolNameArg] || scenario.parameters?.pools?.[poolNameArg] || poolNameArg) : ethers.ZeroAddress;
    log.info(`Resolved Underwriter Pool: ${underwriterPoolAddr}`);

    log.info(`Args: borrower=${borrower.address}, fillDuration=${fillDuration}, protectionDuration=${protectionDuration}, minBuffer=${ethers.formatEther(minBuffer)}, asset=${assetAddr}, model=${fundingModel}, mech=${mechanismType}, strat=${strategyType}, vat=${MCD_VAT}, spot=${MCD_SPOTTER}, cdpMgr=${CDP_MANAGER}, join=${joinAddr}, cdpId=${cdpId}, trigger=${ethers.formatEther(triggerHF)}, target=${ethers.formatEther(targetHF)}, useEthJoin=${mechanism === "CollateralInjection"}, treasury=${protocolTreasury}`);

    const protection = await ProtectionFactory.deploy(
        borrower.address,
        underwriterPoolAddr,
        fillDuration,
        protectionDuration,
        minBuffer,
        assetAddr,
        fundingModel,
        mechanismType,
        strategyType,
        MCD_VAT,
        MCD_SPOTTER,
        CDP_MANAGER,
        MCD_JOIN_DAI,    // _daiJoin
        MCD_JOIN_ETH_A,  // _gemJoin
        cdpId,
        triggerHF,
        targetHF,
        mechanism === "CollateralInjection", // useEthJoin
        protocolTreasury
    );
    await protection.waitForDeployment();
    const protectionAddr = await protection.getAddress();

    log.success(`GhostBuffer '${gbufrName}' setup at: ${protectionAddr}`);

    const { updateNamedEntity } = require("./actor-utils");
    updateNamedEntity(scenarioPath, "gbufrs", gbufrName, {
        address: protectionAddr,
        borrower: borrowerName,
        mechanism,
        strategy,
        triggerHF: "1.1",
        targetHF: targetRatio
    });

    return {
        protectionAddr,
        actor: botName || "default",
        borrower: borrowerName,
        cdpId,
        mechanism,
        strategy,
        triggerHF: "1.1",
        targetHF: targetRatio,
        txHash: protection.deploymentTransaction()?.hash
    };
}

interface CheckHfArgs {
    loan: string;
    scenario: string;
}

export async function checkHf(params: CheckHfArgs) {
    const { ethers } = require("hardhat");
    const { loan: loanName, scenario: scenarioPath } = params;

    if (!loanName || !scenarioPath) {
        throw new Error("Missing arguments: loan, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    if (!loan) throw new Error(`Loan ${loanName} not found in scenario`);

    const protectionAddr = loan.protectionAddr;
    if (!protectionAddr) throw new Error(`Loan ${loanName} does not have a protection contract`);

    const borrowerName = loan.owner;
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Actor ${borrowerName} (owner of ${loanName}) not found`);

    const protection = await ethers.getContractAt([
        "function vat() view returns (address)",
        "function spotter() view returns (address)",
        "function cdpManager() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function triggerHF() view returns (uint256)",
        "function targetHF() view returns (uint256)",
        "function getCurrentPrice(bytes32 ilk) view returns (uint256)"
    ], protectionAddr);

    const vatAddr = await protection.vat();
    const spotterAddr = await protection.spotter();
    const managerAddr = await protection.cdpManager();
    const cdpId = await protection.cdpId();
    const triggerHF = await protection.triggerHF();
    const targetHF = await protection.targetHF();

    const vat = await ethers.getContractAt(IVAT_ABI, vatAddr);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, managerAddr);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, spotterAddr);

    const ilk = await manager.ilks(cdpId);
    const urn = await manager.urns(cdpId);

    const [ink, art] = await vat.urns(ilk, urn);
    const [, rate] = await vat.ilks(ilk);
    const [, mat] = await spotter.ilks(ilk);
    const priceRay = await (protection as any).getCurrentPrice(ilk);

    const totalCollateralValueRAD = BigInt(ink) * BigInt(priceRay);
    const totalDebtValueRAD = BigInt(art) * BigInt(rate);

    let currentHF = 0n;
    if (totalDebtValueRAD > 0n) {
        // HF = (totalCollateralValueRAD * 1e18) / (totalDebtValueRAD * mat / 1e27)
        currentHF = (totalCollateralValueRAD * BigInt(1e18)) / (totalDebtValueRAD * mat / BigInt(1e27));
    }

    const priceFormatted = ethers.formatUnits(priceRay, 27);
    const hfFormatted = ethers.formatEther(currentHF);

    const hfNum = Number(hfFormatted);
    const triggerNum = Number(ethers.formatEther(triggerHF));
    const ceilingNum = 1.35; // Standard EFFICIENCY_CEILING for prototype

    log.info(`--- Vault Status (Loan: ${loanName}) ---`);
    log.info(`Current Price: $${Number(priceFormatted).toFixed(2)}`);
    log.info(`Band: [Floor: ${triggerNum.toFixed(2)}] < (Target: ${Number(ethers.formatEther(targetHF)).toFixed(2)}) < [Ceiling: ${ceilingNum.toFixed(2)}]`);
    log.info(`Current HF: ${hfNum.toFixed(4)}`);

    if (hfNum < triggerNum) {
        log.info(`⚠️  WARNING: Under-collateralized (In Risk Zone)`);
    } else if (hfNum > ceilingNum) {
        log.info(`💎  INFO: Over-collateralized (Efficiency Gain Point)`);
    } else {
        log.success(`Loan is Optimal (Safety Zone).`);
    }

    return {
        loan: loanName,
        price: priceFormatted,
        triggerHF: ethers.formatEther(triggerHF),
        targetHF: ethers.formatEther(targetHF),
        currentHF: hfFormatted,
        isOptimal: hfNum >= triggerNum && hfNum <= ceilingNum
    };
}

interface TopupArgs {
    actor?: string;
    loan: string;
    scenario: string;
    verbose?: boolean;
    v?: boolean;
}

export async function topup(params: TopupArgs) {
    const { ethers } = require("hardhat");
    const { actor: botName, loan: loanName, scenario: scenarioPath } = params;

    if (!loanName || !scenarioPath) {
        throw new Error("Missing arguments: loan, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    if (!loan) throw new Error(`Loan '${loanName}' not found in scenario`);

    const protectionAddr = loan.protectionAddr;
    if (!protectionAddr) throw new Error(`Loan '${loanName}' does not have a protection contract linked. Use 'gbufr link' first.`);

    const botActor = botName ? getActor(scenario, botName) : null;
    const wallet = botActor ? await getWallet(botActor.privateKey) : await getWallet();

    log.info(`Bot ${botName || "default"} triggers protection for loan '${loanName}'...`);
    log.info(`Initializing wallet for ${botName || "default"}...`);
    log.info(`Wallet for ${botName || "default"} is ${wallet.address}`);

    const ethBal = await ethers.provider.getBalance(wallet.address);
    log.info(`Wallet ETH balance: ${ethers.formatEther(ethBal)} ETH`);

    const gbufrName = loan.gbufrName;
    const gbufr = scenario.parameters.gbufrs?.[gbufrName];
    const mechanism = gbufr?.mechanism || "RepayDebt";

    log.info(`Attaching protection at ${protectionAddr}...`);
    const protection = await ethers.getContractAt([
        "function protect()",
        "function totalBuffer() view returns (uint256)",
        "function totalUsed() view returns (uint256)"
    ], protectionAddr, wallet);

    const used = await (protection as any).totalUsed();
    const total = await (protection as any).totalBuffer();
    const symbol = mechanism === "CollateralInjection" ? "WETH" : "DAI";
    log.info(`Buffer status: ${ethers.formatEther(used)} / ${ethers.formatEther(total)} ${symbol} used`);

    log.info(`Calling protect()...`);
    const calldata = protection.interface.encodeFunctionData("protect", []);
    log.info(`Encoded calldata: ${calldata}`);

    const tx = await (protection as any).protect({
        gasLimit: 8_000_000
    });
    log.info(`Tx hash: ${tx.hash}`);
    let receipt;
    try {
        receipt = await tx.wait();
        if (params.verbose) {
            printDebugLogs(receipt);
        }
    } catch (e: any) {
        if (params.verbose && e.receipt) {
            log.error("Transaction REVERTED. Printing debug logs:");
            printDebugLogs(e.receipt);
        }
        throw e;
    }

    const eventIface = new ethers.Interface([
        "event RescueExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount)",
        "event RebalanceExecuted(uint256 hfBefore, uint256 hfAfter, uint256 amount)",
        "event Injected(uint256 amount)",
        "event Reclaimed(uint256 amount)"
    ]);

    let acted = false;
    for (const l of receipt.logs) {
        try {
            const parsed = eventIface.parseLog(l);
            if (parsed?.name === "RescueExecuted") {
                const { hfBefore, hfAfter, amount } = parsed.args;
                log.success(`Rescued: ${ethers.formatEther(hfBefore)} -> ${ethers.formatEther(hfAfter)}`);
                log.info(`Amount injected: ${ethers.formatEther(amount)} ${symbol}`);
                acted = true;
            } else if (parsed?.name === "RebalanceExecuted") {
                const { hfBefore, hfAfter, amount } = parsed.args;
                log.success(`Rebalanced: ${ethers.formatEther(hfBefore)} -> ${ethers.formatEther(hfAfter)}`);
                log.info(`Amount reclaimed: ${ethers.formatEther(amount)}`);
                acted = true;
            } else if (parsed?.name === "Injected") {
                log.info(`>>> INJECTED: ${ethers.formatEther(parsed.args.amount)} ${symbol} into Vault`);
            } else if (parsed?.name === "Reclaimed") {
                log.info(`<<< RECLAIMED: ${ethers.formatEther(parsed.args.amount)} from Vault`);
            }
        } catch (e) { }
    }

    if (!acted) {
        log.info("No action needed (HF in safety/optimal zone).");
    }

    log.success(`Protection routine completed for loan '${loanName}'!`);

    return {
        txHash: tx.hash
    };
}

export async function topupProtocolFee(params: { gbufr: string, amount: string, actor?: string, scenario: string }) {
    const { ethers } = require("hardhat");
    const { gbufr: gbufrName, amount, actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const gbufr = scenario.parameters.gbufrs?.[gbufrName];
    if (!gbufr) throw new Error(`GhostBuffer ${gbufrName} not found`);

    const wallet = actorName ? await getWallet(getActor(scenario, actorName)?.privateKey) : await getWallet();

    log.info(`Topping up protocol fee for ${gbufrName} at ${gbufr.address} with ${amount} ETH...`);
    const buffer = await ethers.getContractAt(["function topupProtocolFee() payable"], gbufr.address, wallet);

    const tx = await buffer.topupProtocolFee({ value: ethers.parseEther(amount) });
    await tx.wait();

    log.success(`Successfully topped up protoocl fee!`);
    return { txHash: tx.hash };
}

interface ComputeTopupArgs {
    loan: string;
    scenario: string;
}

export async function computeTopup(params: ComputeTopupArgs) {
    const { ethers } = require("hardhat");
    const { loan: loanName, scenario: scenarioPath } = params;

    if (!loanName || !scenarioPath) {
        throw new Error("Missing arguments: loan, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    if (!loan) throw new Error(`Loan ${loanName} not found in scenario`);

    const protectionAddr = loan.protectionAddr;
    if (!protectionAddr) throw new Error(`Loan ${loanName} does not have a protection contract`);

    const borrowerName = loan.owner;
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found`);

    const protection = await ethers.getContractAt([
        "function vat() view returns (address)",
        "function spotter() view returns (address)",
        "function cdpManager() view returns (address)",
        "function cdpId() view returns (uint256)",
        "function targetHF() view returns (uint256)",
        "function triggerHF() view returns (uint256)",
        "function getCurrentPrice(bytes32 ilk) view returns (uint256)"
    ], protectionAddr);

    const vatAddr = await protection.vat();
    const spotterAddr = await protection.spotter();
    const managerAddr = await protection.cdpManager();
    const cdpId = await protection.cdpId();
    const targetHF = await protection.targetHF();

    const vat = await ethers.getContractAt(IVAT_ABI, vatAddr);
    const spotter = await ethers.getContractAt(ISPOTTER_ABI, spotterAddr);
    const manager = await ethers.getContractAt(ICDP_MANAGER_ABI, managerAddr);

    const ilk = await manager.ilks(cdpId);
    const urn = await manager.urns(cdpId);

    const [ink, art] = await vat.urns(ilk, urn);
    const [, rate] = await vat.ilks(ilk);
    const [, mat] = await spotter.ilks(ilk);
    const priceRay = await (protection as any).getCurrentPrice(ilk);

    const totalCollateralValueRAD = BigInt(ink) * BigInt(priceRay);
    const totalDebtValueRAD = BigInt(art) * BigInt(rate);

    if (totalDebtValueRAD === 0n) {
        log.info(`Vault for ${borrowerName} has no debt.`);
        return { daiNeeded: "0" };
    }

    const hf = (totalCollateralValueRAD * BigInt(1e18)) / (totalDebtValueRAD * mat / BigInt(1e27));
    const hfFormatted = ethers.formatEther(hf);

    log.info(`--- Top-up Calculation (Loan: ${loanName}) ---`);
    log.info(`Current HF: ${Number(hfFormatted).toFixed(4)}`);
    log.info(`Target HF: ${ethers.formatEther(targetHF)}`);

    if (hf >= targetHF) {
        log.success("Vault is healthy. No top-up needed.");
        return {
            daiNeeded: "0"
        };
    }

    // targetDebtValueRAD = (totalCollateralValueRAD * 1e18) / (targetHF * mat / 1e27)
    const targetDebtValueRAD = (totalCollateralValueRAD * BigInt(1e18)) / (BigInt(targetHF) * mat / BigInt(1e27));
    const daiToRepayRAD = totalDebtValueRAD - targetDebtValueRAD;
    const daiNeeded = ethers.formatUnits(daiToRepayRAD, 45); // RAD is 45 decimals

    log.info(`⚠️  Vault is below target Health Factor!`);
    log.info(`DAI repayment needed to reach ${ethers.formatEther(targetHF)} HF: ${Number(daiNeeded).toFixed(2)} DAI`);

    return {
        loan: loanName,
        currentHF: hfFormatted,
        targetHF: ethers.formatEther(targetHF),
        daiNeeded
    };
}

export async function exitProtection(params: { loan: string, scenario: string, actor?: string }) {
    const { ethers } = require("hardhat");
    const { loan: loanName, scenario: scenarioPath, actor: actorName } = params;

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    if (!loan) throw new Error(`Loan '${loanName}' not found`);

    const bufferAddr = loan.protectionAddr;
    if (!bufferAddr) throw new Error(`No protection linked to loan ${loanName}`);

    let wallet;
    if (actorName) {
        const actor = getActor(scenario, actorName);
        wallet = await getWallet(actor?.privateKey);
    } else {
        wallet = await getWallet();
    }

    const protection = await ethers.getContractAt("MakerProtectionContract", bufferAddr, wallet);

    const expired = await protection.isExpired();
    if (!expired) {
        const expiry = await protection.protectionExpiry();
        const now = Math.floor(Date.now() / 1000);
        log.info(`Protection not yet expired. Expiry in ${Number(expiry) - now} seconds.`);
        return { success: false, reason: "Not expired" };
    }

    const healthy = await protection.isHealthyWithoutBuffer();
    if (!healthy) {
        log.info("Vault is NOT healthy enough for standard exit. Use emergency-exit strategy.");
        return { success: false, reason: "Not healthy" };
    }

    log.info(`Exiting protection for loan ${loanName}...`);
    const tx = await protection.exit();
    await tx.wait();
    log.success(`Successfully exited protection for loan ${loanName}`);
    return { success: true };
}

export async function emergencyExit(params: { loan: string, data?: string, scenario: string, actor?: string, v?: boolean, verbose?: boolean }) {
    const { ethers } = require("hardhat");
    const { loan: loanName, data = "0x", scenario: scenarioPath, actor: actorName, v, verbose } = params;

    const scenario = loadScenario(scenarioPath);
    const loan = scenario.parameters.loans?.[loanName];
    const bufferAddr = loan?.protectionAddr;
    if (!bufferAddr) throw new Error(`No protection linked to loan ${loanName}`);


    let wallet;
    if (actorName) {
        const actor = getActor(scenario, actorName);
        wallet = await getWallet(actor?.privateKey);
    } else {
        wallet = await getWallet();
    }

    const protection = await ethers.getContractAt("MakerProtectionContract", bufferAddr, wallet);

    log.info(`Triggering emergency exit for loan ${loanName}...`);
    const tx = await (protection as any).emergencyExit(data, { gasLimit: 5_000_000 });
    let receipt;
    try {
        receipt = await tx.wait();
        if (v || verbose) {
            await printDebugLogs(receipt);
        }
    } catch (e: any) {
        if ((v || verbose) && e.receipt) {
            log.error("Transaction REVERTED. Printing debug logs:");
            await printDebugLogs(e.receipt);
        }
        throw e;
    }

    const gbufrName = loan.gbufrName;
    const gbufr = scenario.parameters.gbufrs?.[gbufrName];
    const mechanism = gbufr?.mechanism || "RepayDebt";
    const colSymbol = "WETH"; // Assuming WETH for Maker collateral for now or we could derive it
    const debtSymbol = "DAI";

    const mpcIface = new ethers.Interface([
        "event EmergencyRecoveryDetails(uint256 collateralAvailable, uint256 debtReclaimable, uint256 totalDeficit, uint256 priceRay)"
    ]);
    const poolIface = new ethers.Interface([
        "event RecoveryDistributed(address indexed buffer, address indexed bot, uint256 debtRecovered, uint256 collateralRecovered, uint256 botReward, uint256 netProfit)"
    ]);

    let details: any = null;
    let distribution: any = null;

    for (const l of receipt.logs) {
        try {
            const parsedDetails = mpcIface.parseLog(l);
            if (parsedDetails?.name === "EmergencyRecoveryDetails") {
                details = parsedDetails.args;
            }
        } catch (e) { }
        try {
            const parsedPool = poolIface.parseLog(l);
            if (parsedPool?.name === "RecoveryDistributed") {
                distribution = parsedPool.args;
            }
        } catch (e) { }
    }

    if (details) {
        const { collateralAvailable, debtReclaimable, totalDeficit, priceRay } = details;
        log.info(`--- Recovery Audit ---`);
        log.info(`Target Deficit: ${ethers.formatUnits(totalDeficit, 18)} ${mechanism === "CollateralInjection" ? colSymbol : debtSymbol}`);
        log.info(`Vault Price: $${(Number(priceRay) / 1e27).toFixed(2)}`);

        if (mechanism === "CollateralInjection") {
            log.info(`Vault Available Collateral: ${ethers.formatEther(collateralAvailable)} ${colSymbol}`);
            if (collateralAvailable < totalDeficit) {
                log.warn(`Reason for partial recovery: Vault safety margin (5%) reached. Cannot withdraw more ${colSymbol}.`);
            }
        } else {
            // RepayDebt logic
            log.info(`Vault Reclaimable Debt: ${ethers.formatUnits(debtReclaimable, 18)} ${debtSymbol}`);
        }
    }

    if (distribution) {
        const { debtRecovered, collateralRecovered, botReward, netProfit } = distribution;
        log.success(`Recovery Assets Distributed:`);
        if (debtRecovered > 0n) log.info(` - Debt Recovered: ${ethers.formatEther(debtRecovered)} ${debtSymbol}`);
        if (collateralRecovered > 0n) log.info(` - Collateral Recovered: ${ethers.formatEther(collateralRecovered)} ${colSymbol}`);
        log.info(` - Bot Reward Value: $${ethers.formatEther(botReward)}`);
        log.info(` - Net Pool Profit: $${ethers.formatEther(netProfit)}`);
    }

    log.success(`Emergency exit completed for loan ${loanName}`);
    return { success: true, txHash: tx.hash };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "deploy-protection": async (args: string[]) => {
        const params = parseArgs(args);
        return deployProtection({
            name: params.name,
            loan: params.loan,
            ratio: params.ratio,
            actor: params.actor,
            scenario: params.scenario
        });
    },
    "check-hf": async (args: string[]) => {
        const params = parseArgs(args);
        return checkHf({
            loan: params.loan,
            scenario: params.scenario
        });
    },
    "topup": async (args: string[]) => {
        const params = parseArgs(args);
        return topup({
            actor: params.actor,
            loan: params.loan,
            scenario: params.scenario
        });
    },
    "compute-topup": async (args: string[]) => {
        const params = parseArgs(args);
        return computeTopup({
            loan: params.loan,
            scenario: params.scenario
        });
    },
    "exit": async (args: string[]) => {
        const params = parseArgs(args);
        return exitProtection({
            loan: params.loan,
            scenario: params.scenario,
            actor: params.actor
        });
    },
    "emergency-exit": async (args: string[]) => {
        const params = parseArgs(args);
        return emergencyExit({
            loan: params.loan,
            data: params.data,
            scenario: params.scenario,
            actor: params.actor
        });
    }
};
