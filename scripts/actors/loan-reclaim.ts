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

    const protectionAddr = actor.state.protectionAddr;
    if (!protectionAddr) throw new Error(`Protection address not found for ${actorName}`);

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
