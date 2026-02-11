// import { ethers } from "hardhat";
import { parseArgs, log, loadScenario, saveScenario, ActorData, getWallet } from "./actor-utils";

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

interface DeployPoolArgs {
    scenario: string;
    manager?: string;
}

export async function deployUnderwriterPool(params: DeployPoolArgs) {
    const { ethers } = require("hardhat");
    const { scenario: scenarioPath, manager: managerName } = params;

    const scenario = loadScenario(scenarioPath);
    let managerWallet;
    if (managerName) {
        const managerActor = scenario.actors.find((a: any) => a.name === managerName);
        if (managerActor) managerWallet = await getWallet(managerActor.privateKey);
    }
    if (!managerWallet) managerWallet = await getWallet();

    const managerAddr = await managerWallet.getAddress();
    log.info(`Deploying UnderwriterPool with manager ${managerAddr}...`);

    const PoolFactory = await ethers.getContractFactory("UnderwriterPool", managerWallet);
    const pool = await PoolFactory.deploy(managerAddr);
    await pool.waitForDeployment();
    const poolAddr = await pool.getAddress();

    log.success(`UnderwriterPool deployed at: ${poolAddr}`);

    // Set default pricing params
    log.info("Setting default pricing parameters...");
    // base, duration, collateralRate (bps), optimalUtil (bps), surge (bps)
    const tx = await pool.setPricingParams(
        ethers.parseEther("0.01"), // Base
        ethers.parseEther("0.001"), // Duration (per day)
        200,                        // 2% collateral rate
        8000,                       // 80% optimal utilization
        5000                        // 50% surge
    );
    await tx.wait();

    scenario.system = {
        ...scenario.system,
        underwriterPool: poolAddr
    };
    saveScenario(scenarioPath, scenario);

    return { poolAddr, txHash: tx.hash };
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
    },
    "deploy-pool": async (args: string[]) => {
        const params = parseArgs(args);
        return deployUnderwriterPool({
            scenario: params.scenario,
            manager: params.manager
        });
    }
};
