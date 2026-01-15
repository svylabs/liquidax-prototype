// import { ethers } from "hardhat";
import { parseArgs, log, loadScenario, saveScenario, ActorData } from "./actor-utils";

interface CreateActorArgs {
    name: string;
    role?: string;
    funding?: string;
    scenario: string;
}

export async function createActor(params: CreateActorArgs) {
    const { ethers } = require("hardhat");
    const { name, role = "borrower", scenario: scenarioPath, funding: fundingAmount = "1.0" } = params;

    if (!name) throw new Error("Actor name is required");
    if (!scenarioPath) throw new Error("Scenario path is required");

    log.info(`Creating actor ${name} with role ${role} in scenario ${scenarioPath}...`);

    const newWallet = ethers.Wallet.createRandom().connect(ethers.provider);
    const address = await newWallet.getAddress();
    const privateKey = newWallet.privateKey;

    // Fund the new wallet
    const [deployer] = await ethers.getSigners();
    log.info(`Funding ${name} at ${address} with ${fundingAmount} ETH...`);
    const tx = await deployer.sendTransaction({
        to: address,
        value: ethers.parseEther(fundingAmount),
    });
    await tx.wait();

    const scenario = loadScenario(scenarioPath);

    const actorData: ActorData = {
        name,
        address,
        privateKey,
        role,
        state: {}
    };

    scenario.actors.push(actorData);
    saveScenario(scenarioPath, scenario);

    log.success(`Actor ${name} created and funded!`);

    return {
        name,
        address,
        role,
        funding: `${fundingAmount} ETH`,
        txHash: tx.hash
    };
}

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "create-actor": async (args: string[]) => {
        const params = parseArgs(args);
        return createActor({
            name: params.name,
            role: params.role,
            funding: params.funding,
            scenario: params.scenario
        });
    }
};
