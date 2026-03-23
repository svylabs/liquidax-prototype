import { loadScenario, saveScenario, getActor, getWallet, log } from "./actor-utils";
import { DAI } from "../../test/addresses";
import { IERC20_ABI } from "../../test/abis";

interface PoolArgs {
    actor: string;
    scenario: string;
    name: string;
    amount?: string;
    duration?: string;
    buffer?: string;
    loan?: string;
    gbufr?: string;
    treasury?: string;
    strategy?: string;
}

export async function deployPool(params: PoolArgs & { asset?: string, treasury?: string }) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, name: poolName, asset: assetName = "DAI", treasury: treasuryAddr } = params;
    if (!poolName) throw new Error("Pool name required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const wallet = await getWallet(actor.privateKey);
    log.info(`Deploying InstantUnderwriterPool '${poolName}' with manager ${actorName} for asset ${assetName}...`);

    const { MCD_VAT, MCD_SPOTTER, DAI, WETH } = require("../../test/addresses");
    const assetAddr = assetName === "WETH" ? WETH : DAI;
    console.log(`DEBUG: actor.address=${actor.address}, assetAddr=${assetAddr}, MCD_VAT=${MCD_VAT}, MCD_SPOTTER=${MCD_SPOTTER}`);

    const PoolFactory = await ethers.getContractFactory("InstantUnderwriterPool", wallet);
    const pool = await PoolFactory.deploy(actor.address, assetAddr, MCD_VAT, MCD_SPOTTER);
    await pool.waitForDeployment();
    const poolAddr = await pool.getAddress();

    // Set sane pricing params: 15% APR, 80% optimal, 30% surge
    const poolAPR = 1500n;
    const optimalUtilization = 8000n;
    const surgeAPR = 30000n;

    const protocolTreasury = treasuryAddr || (scenario.system && scenario.system.treasury) || ethers.ZeroAddress;
    
    let recourseStrategy = ethers.ZeroAddress;
    if (params.strategy) {
        // Check parameters first, then system (where it's saved after deployment)
        const strat = scenario.parameters.strategies?.[params.strategy] || scenario.system?.strategies?.[params.strategy];
        recourseStrategy = strat?.address || strat || params.strategy;
    }

    if (params.strategy && !ethers.isAddress(recourseStrategy)) {
        throw new Error(`Strategy '${params.strategy}' not found in scenario. Ensure it is deployed before the pool.`);
    }

    await pool.setPricingParams(poolAPR, optimalUtilization, surgeAPR, protocolTreasury, recourseStrategy);

    log.success(`InstantUnderwriterPool '${poolName}' deployed at: ${poolAddr}`);

    if (!scenario.parameters.pools) scenario.parameters.pools = {};
    scenario.parameters.pools[poolName] = poolAddr;

    // Maintain legacy field for backward compatibility if needed, but prefer named pools
    scenario.parameters.poolAddr = poolAddr;

    if (!scenario.system) scenario.system = {};
    if (!scenario.system.pools) scenario.system.pools = {};
    (scenario.system.pools as any)[poolName] = poolAddr;

    saveScenario(scenarioPath, scenario);

    return { poolAddr };
}

export async function stakeInPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, name: poolName, amount } = params;
    if (!amount) throw new Error("Amount required");
    if (!poolName) throw new Error("Pool name required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);

    const poolAddr = scenario.parameters.pools ? scenario.parameters.pools[poolName] : scenario.parameters.poolAddr;
    if (!poolAddr) throw new Error(`Pool '${poolName}' address not found in scenario`);

    const wallet = await getWallet(actor?.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);

    const assetAddr = await pool.asset();
    const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);

    const stakeAmount = ethers.parseEther(amount);
    const stakeSymbol = await asset.symbol();
    log.info(`${actorName} staking ${amount} ${stakeSymbol} in pool '${poolName}'...`);

    await asset.approve(poolAddr, stakeAmount);
    const tx = await pool.deposit(stakeAmount);
    await tx.wait();

    const successSymbol = await asset.symbol();
    log.success(`Successfully staked ${amount} ${successSymbol} in pool '${poolName}'`);
}

export async function buyProtectionFromPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, name: poolName, amount, duration } = params;
    if (!amount || !duration) throw new Error("amount and duration required");
    if (!poolName) throw new Error("Pool name required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const poolAddr = scenario.parameters.pools ? scenario.parameters.pools[poolName] : scenario.parameters.poolAddr;

    let bufferAddr = params.buffer;
    if (!bufferAddr && params.loan) {
        const loan = scenario.parameters.loans?.[params.loan];
        if (loan) bufferAddr = loan.protectionAddr;
    }
    if (!bufferAddr && params.gbufr) {
        const gbufr = scenario.parameters.gbufrs?.[params.gbufr];
        if (gbufr) bufferAddr = gbufr.address;
    }
    if (!bufferAddr) bufferAddr = actor.state.protectionAddr;

    if (!poolAddr) throw new Error(`Pool '${poolName}' address not found in scenario`);
    if (!bufferAddr) throw new Error(`Protection address not found for ${params.loan || params.gbufr || actorName}`);

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);

    const amountWei = ethers.parseEther(amount);
    const durSec = Number(duration);
    const drops = 3n; // Default for simulation

    const [protocolFee, price] = await pool.getPrice(amountWei, durSec);
    const assetAddr = await pool.asset();
    const dai = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);

    const symbol = await dai.symbol();
    log.info(`Underwriter Premium: ${ethers.formatEther(price)} ${symbol}, Protocol Fee: ${ethers.formatEther(protocolFee)} ETH`);

    log.info(`${actorName} purchasing protection from pool '${poolName}'...`);
    log.info(`Approving ${ethers.formatEther(price)} for premium...`);
    await (await dai.approve(poolAddr, price)).wait();

    log.info(`Pushing lease fee: ${ethers.formatEther(protocolFee)} ETH`);
    const tx = await pool.requestLiquidity(amountWei, durSec, drops, bufferAddr, {
        value: protocolFee
    });
    await tx.wait();

    log.success(`Protection purchased from '${poolName}' and GhostBuffer funded!`);
}

export async function withdrawFeesFromPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, name: poolName } = params;
    if (!poolName) throw new Error("Pool name required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const poolAddr = scenario.parameters.pools ? scenario.parameters.pools[poolName] : scenario.parameters.poolAddr;
    if (!poolAddr) throw new Error(`Pool '${poolName}' address not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);

    const assetAddr = await pool.asset();
    const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);
    const symbol = await asset.symbol();

    const fees = await pool.getAccruedFees(actor.address);
    if (fees === 0n) {
        log.warn(`No fees accrued for ${actorName} in pool '${poolName}'`);
        return;
    }

    log.info(`${actorName} withdrawing ${ethers.formatEther(fees)} ${symbol} fees from pool '${poolName}'...`);
    const tx = await pool.withdrawFees();
    await tx.wait();

    log.success(`Successfully withdrawn fees for ${actorName} from pool '${poolName}'`);
}

export async function withdrawStakeFromPool(params: PoolArgs) {
    const { ethers } = require("hardhat");
    const { actor: actorName, scenario: scenarioPath, name: poolName, amount } = params;
    if (!poolName) throw new Error("Pool name required");
    if (!amount) throw new Error("Amount required");

    const scenario = loadScenario(scenarioPath);
    const actor = getActor(scenario, actorName);
    if (!actor) throw new Error(`Actor ${actorName} not found`);

    const poolAddr = scenario.parameters.pools ? scenario.parameters.pools[poolName] : scenario.parameters.poolAddr;
    if (!poolAddr) throw new Error(`Pool '${poolName}' address not found in scenario`);

    const wallet = await getWallet(actor.privateKey);
    const pool = await ethers.getContractAt("InstantUnderwriterPool", poolAddr, wallet);

    const assetAddr = await pool.asset();
    const asset = await ethers.getContractAt(IERC20_ABI, assetAddr, wallet);
    const symbol = await asset.symbol();

    const stakeAmount = ethers.parseEther(amount);
    log.info(`${actorName} withdrawing ${amount} ${symbol} stake from pool '${poolName}'...`);
    
    const tx = await pool.withdrawStake(stakeAmount);
    await tx.wait();

    log.success(`Successfully withdrawn ${amount} ${symbol} stake for ${actorName} from pool '${poolName}'`);
}
