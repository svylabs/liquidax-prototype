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

export async function setupProtocol(params: { scenario: string, baseFee?: string, rate?: string }) {
    const { ethers } = require("hardhat");
    const { scenario: scenarioPath, baseFee = "0.01", rate = "0" } = params;

    const scenario = loadScenario(scenarioPath);
    const [deployer] = await ethers.getSigners();

    log.info("Deploying Protocol Architecture...");

    // 1. Deploy Governance
    const GovFactory = await ethers.getContractFactory("ProtocolGovernance", deployer);
    const governance = await GovFactory.deploy(
        ethers.parseEther(baseFee),
        ethers.parseEther(rate)
    );
    await governance.waitForDeployment();
    const govAddr = await governance.getAddress();
    log.success(`ProtocolGovernance deployed at: ${govAddr}`);

    // 2. Deploy Treasury
    const TreasuryFactory = await ethers.getContractFactory("ProtocolTreasury", deployer);
    const treasury = await TreasuryFactory.deploy(govAddr);
    await treasury.waitForDeployment();
    const treasuryAddr = await treasury.getAddress();
    log.success(`ProtocolTreasury deployed at: ${treasuryAddr}`);

    if (!scenario.system) scenario.system = {};
    scenario.system.governance = govAddr;
    scenario.system.treasury = treasuryAddr;

    saveScenario(scenarioPath, scenario);

    return { governance: govAddr, treasury: treasuryAddr };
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
    "setup-protocol": async (args: string[]) => {
        const params = parseArgs(args);
        return setupProtocol({
            scenario: params.scenario,
            baseFee: params.basefee,
            rate: params.rate
        });
    }
};
