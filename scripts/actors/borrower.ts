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
    log.info(`DEBUG: Dust Limit for ETH-A is ${Number(dust / 10n ** 40n) / 1e5} DAI`);

    log.info(`Depositing ${ethAmount} ETH and borrowing ${daiAmount} DAI...`);

    const openLockDrawCalldata = proxyActions.interface.encodeFunctionData(
        "openLockETHAndDraw",
        [CDP_MANAGER, MCD_JUG, MCD_JOIN_ETH_A, MCD_JOIN_DAI, ILK_ETH_A, drawDai]
    );

    const tx = await proxy.execute(PROXY_ACTIONS, openLockDrawCalldata, {
        value: lockEth,
        gasLimit: 8_000_000, // Increased limit for fork stability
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
        "function deposit(uint256 amount) external",
        "function asset() view returns (address)"
    ], protectionAddr, wallet);

    const assetAddr = await protection.asset();
    const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);

    const depositAmount = ethers.parseEther(amount);

    log.info(`Approving ${amount} units of asset...`);
    await (await asset.approve(protectionAddr, depositAmount)).wait();

    const tx = await protection.deposit(depositAmount);
    await tx.wait();

    log.success(`Successfully deposited ${amount} ETH to Ghost Buffer`);

    return {
        protectionAddr,
        amountSent: amount,
        txHash: tx.hash
    };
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
    "deposit-eth": async (args: string[]) => {
        const params = parseArgs(args);
        return depositEth({
            actor: params.actor,
            amount: params.amount,
            scenario: params.scenario
        });
    }
};
