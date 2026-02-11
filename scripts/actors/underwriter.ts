// import { ethers } from "hardhat";
import { getWallet, parseArgs, log, loadScenario, getActor } from "./actor-utils";

interface DepositEthArgs {
    actor?: string;
    borrower: string;
    amount: string;
    scenario: string;
}

interface DepositToPoolArgs {
    actor: string;
    amount: string;
    scenario: string;
}

export async function depositToPool(params: DepositToPoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, amount, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const poolAddr = (scenario as any).system?.underwriterPool;
    if (!poolAddr) throw new Error("UnderwriterPool address not found in scenario");

    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    log.info(`Underwriter ${actorName} depositing ${amount} ETH to UnderwriterPool (${poolAddr})...`);

    const pool = await ethers.getContractAt([
        "function deposit() external payable"
    ], poolAddr, wallet);

    const depositAmount = ethers.parseEther(amount);
    const tx = await pool.deposit({ value: depositAmount });
    await tx.wait();

    log.success(`Successfully deposited ${amount} ETH to UnderwriterPool`);

    return {
        actor: actorName,
        poolAddr,
        amountSent: amount,
        txHash: tx.hash
    };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "deposit-to-pool": async (args: string[]) => {
        const params = parseArgs(args);
        return depositToPool({
            actor: params.actor,
            amount: params.amount,
            scenario: params.scenario
        });
    }
};
