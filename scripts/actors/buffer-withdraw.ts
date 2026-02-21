import { loadScenario, getActor, getWallet, log } from "./actor-utils";

interface BufferWithdrawArgs {
    actor?: string;
    borrower: string;
    scenario: string;
}

export async function withdrawFromBuffer(params: BufferWithdrawArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, borrower: borrowerName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const borrower = getActor(scenario, borrowerName);
    if (!borrower) throw new Error(`Borrower ${borrowerName} not found in scenario`);

    const protectionAddr = borrower.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Protection address not found for ${borrowerName}`);

    let wallet;
    if (actorName) {
        const actor = getActor(scenario, actorName);
        if (!actor) throw new Error(`Actor ${actorName} not found`);
        wallet = await getWallet(actor.privateKey);
    } else {
        wallet = await getWallet();
    }

    log.info(`${actorName || 'Default'} withdrawing funds from Ghost Buffer for ${borrowerName} (Peglock: ${protectionAddr})...`);

    const protection = await ethers.getContractAt([
        "function withdraw() external"
    ], protectionAddr, wallet);

    const tx = await (protection as any).withdraw();
    await tx.wait();

    log.success(`Successfully withdrawn funds from Ghost Buffer for ${borrowerName}`);

    return {
        signer: actorName || "Default",
        borrower: borrowerName,
        protection: protectionAddr
    };
}
