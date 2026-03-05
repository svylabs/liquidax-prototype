import { loadScenario, getActor, getWallet, log } from "./actor-utils";

interface ReclaimVaultArgs {
    actor: string;
    scenario: string;
}

export async function reclaimVault(params: ReclaimVaultArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found in scenario`);

    let protectionAddr = actor.state?.protectionAddr;
    if (!protectionAddr) {
        // Fallback: look for loans owned by this actor
        const loan = Object.values(scenario.parameters.loans || {}).find((l: any) => l.owner === actorName && l.protectionAddr);
        if (loan) {
            protectionAddr = (loan as any).protectionAddr;
        }
    }

    if (!protectionAddr) throw new Error(`Protection address not found for ${actorName} in state or loans.`);

    const wallet = await getWallet(actor.privateKey);
    log.info(`${actorName} reclaiming vault from ${protectionAddr}...`);

    const protection = await ethers.getContractAt([
        "function reclaimVault() external"
    ], protectionAddr, wallet);

    const tx = await (protection as any).reclaimVault();
    await tx.wait();

    log.success(`Successfully reclaimed vault for ${actorName}`);

    return {
        actor: actorName,
        protection: protectionAddr
    };
}
