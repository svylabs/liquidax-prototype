import { ethers } from "hardhat";
import { parseArgs, log, loadScenario, saveScenario, ActorData } from "./actor-utils";

export const actions: Record<string, (args: string[]) => Promise<any>> = {
    "create-actor": async (args: string[]) => {
        const params = parseArgs(args);
        const name = params.name;
        const role = params.role || "borrower";
        const scenarioPath = params.scenario;
        const fundingAmount = params.funding || "10.0";

        if (!name) throw new Error("Actor name is required: --name <name>");
        if (!scenarioPath) throw new Error("Scenario path is required: --scenario <path>");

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
};
