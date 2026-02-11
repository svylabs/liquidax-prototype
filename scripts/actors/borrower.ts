// import { ethers } from "hardhat"; // Removed to prevent circular dependency
import { parseArgs } from "./actor-utils"; // recursive import? No.
import {
    IPROXY_REGISTRY_ABI,
    IDS_PROXY_ABI,
    IPROXY_ACTIONS_ABI,
    ICDP_MANAGER_ABI,
    IERC20_ABI,
    IVAT_ABI
} from "../../test/abis";
import {
    PROXY_REGISTRY,
    PROXY_ACTIONS,
    CDP_MANAGER,
    MCD_JUG,
    MCD_VAT,
    MCD_JOIN_ETH_A,
    MCD_JOIN_DAI,
    ILK_ETH_A,
    DAI,
} from "../../test/addresses";
import { getWallet, log, loadScenario, updateScenarioActor, getActor } from "./actor-utils";

interface OpenVaultArgs {
    eth?: string;
    dai?: string;
    scenario?: string;
    actor?: string;
}

export async function openVault(params: OpenVaultArgs) {
    const { ethers } = require("hardhat");
    const { eth: ethAmount = "1.0", dai: daiAmount = "100", scenario: scenarioPath, actor: actorName } = params;

    let wallet;
    if (scenarioPath && actorName) {
        const scenario = loadScenario(scenarioPath);
        const actor = getActor(scenario, actorName);
        if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);
        wallet = await getWallet(actor.privateKey);
    } else {
        wallet = await getWallet();
    }

    const userAddr = await wallet.getAddress();
    log.info(`Using wallet: ${userAddr} (${actorName || "Default"})`);

    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, wallet);
    let proxyAddr = await registry.proxies(userAddr);
    if (proxyAddr === ethers.ZeroAddress) {
        log.info("No DSProxy found. Building one...");
        await (await registry.build()).wait();
        proxyAddr = await registry.proxies(userAddr);
        log.info(`DSProxy built at: ${proxyAddr}`);
    }

    const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
    const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

    const lockEth = ethers.parseEther(ethAmount);
    const drawDai = ethers.parseEther(daiAmount);

    const vat = await ethers.getContractAt(IVAT_ABI, MCD_VAT);
    const { dust } = await vat.ilks(ILK_ETH_A);
    log.info(`DEBUG: Dust Limit for ETH-A is ${ethers.formatEther(dust)} DAI`);

    log.info(`Depositing ${ethAmount} ETH and borrowing ${daiAmount} DAI...`);

    const openLockDrawCalldata = proxyActions.interface.encodeFunctionData(
        "openLockETHAndDraw",
        [CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, ILK_ETH_A, drawDai]
    );

    const tx = await proxy.execute(PROXY_ACTIONS, openLockDrawCalldata, {
        value: lockEth,
        gasLimit: 3_000_000, // Explicit limit to bypass estimation issues
    });

    log.info(`Transaction sent: ${tx.hash}`);
    const receipt = await tx.wait();

    let cdpId = "TBD";
    const managerInterface = new ethers.Interface(ICDP_MANAGER_ABI);
    for (const logItem of receipt?.logs || []) {
        if (logItem.address.toLowerCase() === CDP_MANAGER.toLowerCase()) {
            try {
                const parsed = managerInterface.parseLog(logItem);
                if (parsed?.name === "NewCdp") {
                    cdpId = parsed.args.cdp.toString();
                    log.info(`Captured CDP ID: ${cdpId}`);
                }
            } catch (e) { }
        }
    }

    const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
    const balance = await dai.balanceOf(userAddr);
    const formattedBalance = ethers.formatEther(balance);
    log.success(`New DAI Balance: ${formattedBalance} DAI`);

    if (scenarioPath && actorName) {
        updateScenarioActor(scenarioPath, actorName, (actor) => {
            actor.state.cdpId = cdpId;
            actor.state.ethDeposited = (Number(actor.state.ethDeposited) || 0) + Number(ethAmount);
            actor.state.daiBorrowed = (Number(actor.state.daiBorrowed) || 0) + Number(daiAmount);
        });
        log.info(`Scenario ${scenarioPath} updated for actor ${actorName}.`);
    }

    return {
        cdpId,
        ethDeposited: ethAmount,
        daiBorrowed: daiAmount,
        daiBalance: formattedBalance,
        txHash: tx.hash
    };
}

interface CheckBalanceArgs {
    scenario?: string;
    actor?: string;
}

export async function checkBalance(params: CheckBalanceArgs) {
    const { ethers } = require("hardhat");
    const { scenario: scenarioPath, actor: actorName } = params;

    let wallet;
    if (scenarioPath && actorName) {
        const scenario = loadScenario(scenarioPath);
        const actor = getActor(scenario, actorName);
        if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);
        wallet = await getWallet(actor.privateKey);
    } else {
        wallet = await getWallet();
    }

    const userAddr = await wallet.getAddress();
    const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);
    const ethBal = await ethers.provider.getBalance(userAddr);
    const daiBal = await dai.balanceOf(userAddr);

    const ethBalFormatted = ethers.formatEther(ethBal);
    const daiBalFormatted = ethers.formatEther(daiBal);

    log.info(`Actor: ${actorName || "Default"}`);
    log.info(`Wallet: ${userAddr}`);
    log.info(`ETH Balance: ${ethBalFormatted} ETH`);
    log.info(`DAI Balance: ${daiBalFormatted} DAI`);

    return {
        ethBalance: ethBalFormatted,
        daiBalance: daiBalFormatted
    };
}

interface ProtectVaultArgs {
    scenario: string;
    actor: string;
}

export async function protectVault(params: ProtectVaultArgs) {
    const { ethers } = require("hardhat");
    const { scenario: scenarioPath, actor: actorName } = params;

    if (!scenarioPath || !actorName) {
        throw new Error("Missing actor name or scenario path");
    }

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const cdpId = actor.state.cdpId;
    const protectionAddr = actor.state.protectionAddr;

    if (!cdpId || cdpId === "TBD") throw new Error("CDP ID not found in actor state");
    if (!protectionAddr) throw new Error("Protection address not found in actor state. Deploy it first.");

    const wallet = await getWallet(actor.privateKey);
    const userAddr = await wallet.getAddress();

    const registry = await ethers.getContractAt(IPROXY_REGISTRY_ABI, PROXY_REGISTRY, wallet);
    let proxyAddr = await registry.proxies(userAddr);
    if (proxyAddr === ethers.ZeroAddress) throw new Error("DSProxy not found for borrower");

    const proxy = await ethers.getContractAt(IDS_PROXY_ABI, proxyAddr, wallet);
    const proxyActions = await ethers.getContractAt(IPROXY_ACTIONS_ABI, PROXY_ACTIONS, wallet);

    log.info(`Transferring Vault ${cdpId} to ProtectionContract ${protectionAddr}...`);

    const giveCalldata = proxyActions.interface.encodeFunctionData("give", [CDP_MANAGER, cdpId, protectionAddr]);
    const tx = await proxy.execute(PROXY_ACTIONS, giveCalldata);
    await tx.wait();

    log.success(`Vault ${cdpId} protected! Ownership transferred to ${protectionAddr}`);

    updateScenarioActor(scenarioPath, actorName, (a) => {
        a.state.isProtected = true;
    });

    return {
        cdpId,
        protectionAddr,
        txHash: tx.hash
    };
}

interface BorrowerDepositEthArgs {
    actor: string;
    amount: string;
    scenario: string;
}

export async function depositEth(params: BorrowerDepositEthArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, amount, scenario: scenarioPath } = params;

    if (!actorName || !amount || !scenarioPath) {
        throw new Error("Missing arguments: actor, amount, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const protectionAddr = actor.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Actor ${actorName} does not have a protection contract deployed`);

    const wallet = await getWallet(actor.privateKey);

    log.info(`Borrower ${actorName} depositing ${amount} ETH to Ghost Buffer (Protection: ${protectionAddr})...`);

    const protection = await ethers.getContractAt([
        "function deposit(address token, uint256 amount) external payable"
    ], protectionAddr, wallet);

    const depositAmount = ethers.parseEther(amount);
    const tx = await protection.deposit(ethers.ZeroAddress, depositAmount, { value: depositAmount });
    await tx.wait();

    log.success(`Successfully deposited ${amount} ETH to Ghost Buffer`);

    return {
        protectionAddr,
        amountSent: amount,
        txHash: tx.hash
    };
}


interface BuyProtectionArgs {
    actor: string;
    scenario: string;
    duration?: string;
    drops?: string;
}

export async function buyProtection(params: BuyProtectionArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, duration = "30", drops = "3" } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    const poolAddr = (scenario as any).system?.underwriterPool;

    if (!actor || !poolAddr) throw new Error("Actor or UnderwriterPool address not found");

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt([
        "function getPrice(uint256,uint256,uint256) view returns (uint256)",
        "function calculateSurvivalBuffer(uint256,uint256,uint256,uint256) view returns (uint256)",
        "function buyProtection(uint256,uint256,uint256) payable returns (address)"
    ], poolAddr, wallet);

    // 1. Get current state for survival math
    // We'll use a mocked/fixed version for prototype if full introspect is too heavy
    const debtWei = ethers.parseEther(String(actor.state.daiBorrowed || "10000"));
    const currentPrice = ethers.parseUnits("2500", 27); // Mocked for now, should pull from oracle
    const ltv = 8000; // 80%

    log.info(`Calculating survival buffer for ${drops} drops...`);
    const bufferAmount = await pool.calculateSurvivalBuffer(debtWei, currentPrice, ltv, drops);
    log.info(`Required Buffer: ${ethers.formatEther(bufferAmount)} ETH`);

    // 2. Calculate Premium
    const currentHF = ethers.parseEther("2.0"); // Mocked setup HF
    const durationSec = Number(duration) * 86400;
    const premium = await pool.getPrice(bufferAmount, durationSec, currentHF);
    log.info(`Estimated Premium: ${ethers.formatEther(premium)} ETH`);

    // 3. Buy Protection
    log.info(`Buying protection from UnderwriterPool...`);
    const tx = await pool.buyProtection(bufferAmount, durationSec, currentHF, { value: premium });
    const receipt = await tx.wait();

    // Capture GhostBuffer address from event or return
    // Simple way: check receipt for Deployed event or just trust the next log
    let ghostBufferAddr = "";
    // In UnderwriterPool.sol: event Deployed(address indexed buffer, uint256 amount);
    const poolInterface = new ethers.Interface(["event Deployed(address indexed buffer, uint256 amount)"]);
    for (const l of receipt.logs) {
        try {
            const parsed = poolInterface.parseLog(l);
            if (parsed?.name === "Deployed") {
                ghostBufferAddr = parsed.args.buffer;
            }
        } catch (e) { }
    }

    log.success(`GhostBuffer deployed at: ${ghostBufferAddr}`);

    updateScenarioActor(scenarioPath, actorName, (a) => {
        a.state.ghostBufferAddr = ghostBufferAddr;
        a.state.premiumPaid = ethers.formatEther(premium);
    });

    return {
        ghostBufferAddr,
        premium: ethers.formatEther(premium),
        txHash: tx.hash
    };
}

interface AuthorizeProtectorArgs {
    actor: string;
    scenario: string;
    protectionAddr: string;
    ghostBufferAddr: string;
}

export async function authorizeProtector(params: AuthorizeProtectorArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, protectionAddr, ghostBufferAddr } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const wallet = await getWallet(actor.privateKey);
    const buffer = await ethers.getContractAt([
        "function setProtector(address) external"
    ], ghostBufferAddr, wallet);

    log.info(`Alice authorizing Protector ${protectionAddr} on GhostBuffer ${ghostBufferAddr}...`);
    const tx = await buffer.setProtector(protectionAddr);
    await tx.wait();

    log.success("Protector authorized successfully.");
    return { txHash: tx.hash };
}

export async function refillVault(params: { actor: string, amount: string, scenario: string }) {
    const { ethers } = require("hardhat");
    const { actor: actorName, amount, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const protectionAddr = actor.state.protectionAddr;
    if (!protectionAddr) throw new Error("Protection address not found");

    const wallet = await getWallet(actor.privateKey);
    const protection = await ethers.getContractAt([
        "function refillVault() external payable"
    ], protectionAddr, wallet);

    log.info(`Alice refilling vault ${actor.state.cdpId} with ${amount} ETH...`);
    const tx = await protection.refillVault({ value: ethers.parseEther(amount) });
    await tx.wait();

    log.success("Vault refilled successfully.");
    return { txHash: tx.hash };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "open-vault": async (args: string[]) => {
        const params = parseArgs(args);
        return openVault({
            eth: params.eth,
            dai: params.dai,
            scenario: params.scenario,
            actor: params.actor
        });
    },
    "check-balance": async (args: string[]) => {
        const params = parseArgs(args);
        return checkBalance({
            scenario: params.scenario,
            actor: params.actor
        });
    },
    "protect-vault": async (args: string[]) => {
        const params = parseArgs(args);
        return protectVault({
            scenario: params.scenario,
            actor: params.actor
        });
    },
    "buy-protection": async (args: string[]) => {
        const params = parseArgs(args);
        return buyProtection({
            actor: params.actor,
            scenario: params.scenario,
            duration: params.duration,
            drops: params.drops
        });
    },
    "authorize-protector": async (args: string[]) => {
        const params = parseArgs(args);
        return authorizeProtector({
            actor: params.actor,
            scenario: params.scenario,
            protectionAddr: params.protectionAddr,
            ghostBufferAddr: params.ghostBufferAddr
        });
    },
    "refill-vault": async (args: string[]) => {
        const params = parseArgs(args);
        return refillVault({
            actor: params.actor,
            amount: params.amount,
            scenario: params.scenario
        });
    }
};
