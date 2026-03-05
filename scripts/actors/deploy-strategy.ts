import { getWallet, loadScenario, saveScenario, log } from "./actor-utils";

export async function deployStrategy(params: { name: string, scenario: string, actor?: string }) {
    const { ethers } = require("hardhat");
    const { name, scenario: scenarioPath, actor: actorName } = params;

    const scenario = loadScenario(scenarioPath);
    const wallet = actorName ? await getWallet(getActor(scenario, actorName)?.privateKey) : await getWallet();

    log.info(`Deploying strategy ${name}...`);
    const StrategyFactory = await ethers.getContractFactory(name, wallet);
    const strategy = await StrategyFactory.deploy();
    await strategy.waitForDeployment();
    const strategyAddr = await strategy.getAddress();

    log.success(`Strategy ${name} deployed at: ${strategyAddr}`);

    if (!scenario.system) scenario.system = {};
    if (!scenario.system.strategies) scenario.system.strategies = {};
    scenario.system.strategies[name] = strategyAddr;

    saveScenario(scenarioPath, scenario);

    return { name, address: strategyAddr };
}

function getActor(scenario: any, name: string) {
    return scenario.actors.find((a: any) => a.name === name);
}
