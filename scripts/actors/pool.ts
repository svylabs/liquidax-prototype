import { loadScenario, saveScenario, getActor, getWallet, log } from "./actor-utils";
import { DAI } from "../../test/addresses";
import { IERC20_ABI } from "../../test/abis";

interface PoolArgs {
    actor: string;
    scenario: string;
    amount?: string;
    duration?: string;
    buffer?: string;
}

export async function deployPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath } = params;

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const wallet = await getWallet(actor.privateKey);
    log.info(`Deploying InstantUnderwriterPool with manager ${actorName}...`);

    const { MCD_VAT, MCD_SPOTTER } = require("../../test/addresses");
    const PoolFactory = await ethers.getContractFactory("InstantUnderwriterPool", wallet);
    const pool = await PoolFactory.deploy(actor.address, DAI, MCD_VAT, MCD_SPOTTER);
    await pool.waitForDeployment();
    const poolAddr = await pool.getAddress();

    // Set sane pricing params: 0.01 ETH base, 0 duration, 15% APR, 80% optimal, 30% surge
    const baseRate = ethers.parseEther("0.01");
    const durationRate = 0n;
    const poolAPR = 1500n;
    const optimalUtilization = 8000n;
    const surgeAPR = 30000n;

    await pool.setPricingParams(baseRate, durationRate, poolAPR, optimalUtilization, surgeAPR);

    log.success(`InstantUnderwriterPool deployed at: ${poolAddr}`);

    scenario.parameters.poolAddr = poolAddr;
    if (!scenario.system) scenario.system = {};
    (scenario.system as any).instantPool = poolAddr;
    saveScenario(scenarioPath, scenario);

    return { poolAddr };
}

export async function stakeInPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, amount } = params;
    if (!amount) throw new Error("Amount required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    const poolAddr = scenario.parameters.poolAddr;
    if (!poolAddr) throw new Error("Pool address not found in scenario");

    const wallet = await getWallet(actor?.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);
    const dai = await ethers.getContractAt(IERC20_ABI, DAI, wallet);

    const stakeAmount = ethers.parseEther(amount);
    log.info(`${actorName} staking ${amount} DAI in pool...`);

    await dai.approve(poolAddr, stakeAmount);
    const tx = await pool.deposit(stakeAmount);
    await tx.wait();

    log.success(`Successfully staked ${amount} DAI in pool`);
}

export async function buyProtectionFromPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, amount, duration } = params;
    if (!amount || !duration) throw new Error("amount and duration required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const poolAddr = scenario.parameters.poolAddr;
    const bufferAddr = actor.state.protectionAddr;
    if (!poolAddr) throw new Error("Pool address not found in scenario");
    if (!bufferAddr) throw new Error(`Protection address not found for ${actorName}`);

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);

    const amountWei = ethers.parseEther(amount);
    const durSec = Number(duration);

    const price = await pool.getPrice(amountWei, durSec);
    log.info(`Price for ${amount} DAI buffer over ${duration}s is ${ethers.formatEther(price)} ETH`);

    log.info(`${actorName} purchasing protection from pool...`);
    const tx = await pool.requestLiquidity(amountWei, durSec, bufferAddr, { value: price });
    await tx.wait();

    log.success(`Protection purchased and GhostBuffer funded!`);
}
