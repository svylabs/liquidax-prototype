// import { ethers } from "hardhat";
import { getWallet, parseArgs, log, loadScenario, getActor } from "./actor-utils";

interface DepositEthArgs {
    actor?: string;
    borrower: string;
    amount: string;
    scenario: string;
}

export async function depositEth(params: DepositEthArgs) {
    const { ethers } = require("hardhat");
    const { actor: selfName, borrower: borrowerName, amount, scenario: scenarioPath } = params;

    if (!borrowerName || !amount || !scenarioPath) {
        throw new Error("Missing arguments: borrower, amount, scenario");
    }

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Borrower ${borrowerName} does not have a protection contract deployed`);

    const self = selfName ? getActor(scenario, selfName) : null;
    const wallet = self ? await getWallet(self.privateKey) : await getWallet();

    log.info(`Underwriter ${selfName || "default"} depositing ${amount} ETH to Ghost Buffer (Protection: ${protectionAddr})...`);

    const protection = await ethers.getContractAt([
        "function deposit(address token, uint256 amount) external payable"
    ], protectionAddr, wallet);

    const depositAmount = ethers.parseEther(amount);
    const tx = await protection.deposit(ethers.ZeroAddress, depositAmount, { value: depositAmount });
    await tx.wait();

    log.success(`Successfully deposited ${amount} ETH to Ghost Buffer for ${borrowerName}`);

    return {
        borrower: borrowerName,
        protectionAddr,
        amountSent: amount,
        txHash: tx.hash
    };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "deposit-eth": async (args: string[]) => {
        const params = parseArgs(args);
        return depositEth({
            actor: params.actor,
            borrower: params.borrower,
            amount: params.amount,
            scenario: params.scenario
        });
    }
};
