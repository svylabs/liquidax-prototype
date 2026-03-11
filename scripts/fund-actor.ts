import { getActor, loadScenario, log } from "./actors/actor-utils";

async function main() {
    const scenarioPath = process.env.SCENARIO;
    const actorName = process.env.ACTOR;
    const amount = process.env.AMOUNT || "100";

    if (!scenarioPath || !actorName) {
        console.error("Usage: SCENARIO=<path> ACTOR=<name> [AMOUNT=<eth>] npx hardhat run scripts/fund-actor.ts");
        process.exit(1);
    }

    const { ethers } = require("hardhat");
    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const [deployer] = await ethers.getSigners();
    const amountWei = ethers.parseEther(amount);

    log.info(`Funding ${actorName} (${actor.address}) with ${amount} ETH from deployer...`);
    const tx = await deployer.sendTransaction({
        to: actor.address,
        value: amountWei
    });
    await tx.wait();

    log.success(`Funded ${actorName}.`);
}

main().catch(console.error);
