import { scope, task } from "hardhat/config";
import { createActor } from "../scripts/actors/system";
import { openVault, checkBalance, protectVault, buyProtection, getQuote, authorizeProtector, refillVault } from "../scripts/actors/borrower";
import { deployProtection, topup, computeTopup } from "../scripts/actors/bot";
import { updatePrice } from "../scripts/actors/oracle";
import { introspectLoan } from "../scripts/actors/loan-introspect";
import { depositIntoBuffer } from "../scripts/actors/buffer-deposit";

// --- Scopes ---

const actorScope = scope("actor", "Manage Liquidax identities and wallets");
const gbufrScope = scope("gbufr", "Core Gbufr protocol operations");
const poolScope = scope("pool", "Manage InstantUnderwriterPool operations");
const oracleScope = scope("oracle", "Manage market data and price feeds");

// Legacy/Internal Scopes (Kept for specific infrastructure management)
const loanScope = scope("loan", "Internal MakerDAO Vault management");
const peglockScope = scope("peglock", "Internal protection infrastructure management");
const bufferScope = scope("buffer", "Internal Ghost Buffer management");
const morphoScope = scope("morpho", "Manage Morpho Blue positions and protection");
const aaveScope = scope("aave", "Manage Aave V3 positions and protection");
const compoundScope = scope("compound", "Manage Compound III positions and protection");

// --- Actor Scope ---

actorScope.task("create", "Create a new actor identity (wallet)")
    .addParam("name", "Name of the actor")
    .addOptionalParam("role", "Role of the actor (borrower, bot, underwriter)", "borrower")
    .addOptionalParam("funding", "Amount of ETH to fund", "1.0")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await createActor(taskArgs);
    });

actorScope.task("check", "Check ETH and DAI balances of an actor")
    .addOptionalParam("actor", "Actor name in scenario")
    .addOptionalParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await checkBalance(taskArgs);
    });

actorScope.task("wrap", "Wrap ETH into WETH for an actor")
    .addParam("actor", "Actor name")
    .addParam("amount", "Amount of ETH to wrap")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { ethers } = require("hardhat");
        const { loadScenario, getActor, getWallet } = require("../scripts/actors/actor-utils");
        const { WETH } = require("../test/addresses");

        const scenario = loadScenario(taskArgs.scenario);
        const actor = getActor(scenario, taskArgs.actor);
        if (!actor) throw new Error("Actor not found");

        const wallet = await getWallet(actor.privateKey);
        const weth = await ethers.getContractAt([
            "function deposit() public payable",
            "function balanceOf(address) view returns (uint256)"
        ], WETH, wallet);

        console.log(`Wrapping ${taskArgs.amount} ETH for ${taskArgs.actor}...`);
        await (await weth.deposit({ value: ethers.parseEther(taskArgs.amount) })).wait();
        console.log(`Done! New WETH Balance: ${ethers.formatEther(await weth.balanceOf(actor.address))} WETH`);
    });

// --- Gbufr Scope (Public API) ---

gbufrScope.task("init", "Initialize protocol infrastructure (Governance & Treasury)")
    .addOptionalParam("basefee", "Base protocol fee in ETH", "0.01")
    .addOptionalParam("rate", "Protocol fee rate per second", "0")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { setupProtocol } = require("../scripts/actors/system");
        await setupProtocol(taskArgs);
    });

gbufrScope.task("introspect", "Comprehensive health and state report of a loan")
    .addParam("loan", "Name of the loan")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await introspectLoan(taskArgs);
    });

gbufrScope.task("quote", "Get a quote for protection (Band Model)")
    .addParam("loan", "Loan name")
    .addOptionalParam("duration", "Protection duration in days", "30")
    .addOptionalParam("drops", "Number of price drops to survive", "3")
    .addOptionalParam("amount", "Fixed buffer amount to quote (Asset)")
    .addOptionalParam("targethf", "Target Health Factor to reach with this funding")
    .addOptionalParam("pool", "Pool name", "MainPool") // Default to MainPool if not specified
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await getQuote(taskArgs);
    });

gbufrScope.task("fund", "Buy protection and fund the Bot Gastank (Premium + Lease Fee)")
    .addParam("loan", "Loan name")
    .addOptionalParam("duration", "Protection duration in days", "30")
    .addOptionalParam("drops", "Number of price drops to survive (Bot Bounties)", "3")
    .addOptionalParam("amount", "Fixed buffer amount to fund (Asset)")
    .addOptionalParam("targethf", "Target Health Factor to reach with this funding")
    .addOptionalParam("premium", "Manual premium amount (DAI) - overrides quote")
    .addOptionalParam("pool", "Pool name", "MainPool")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await buyProtection(taskArgs);
    });

gbufrScope.task("setup", "Deploy a clean GhostBuffer for a loan (No initial fee)")
    .addParam("name", "Name of the GhostBuffer")
    .addParam("loan", "Loan name")
    .addOptionalParam("actor", "Bot signer name (optional)")
    .addOptionalParam("model", "Funding model (FillOrKill, Instant)", "Instant")
    .addOptionalParam("mechanism", "Protection mechanism (CollateralInjection, RepayDebt)", "RepayDebt")
    .addOptionalParam("strategy", "Protection strategy (DynamicBand, OneShot)", "DynamicBand")
    .addOptionalParam("duration", "Protection duration in days", "30")
    .addOptionalParam("ratio", "Target Health Factor ratio", "1.2")
    .addOptionalParam("minbuffer", "Minimum buffer amount in Asset", "1000")
    .addOptionalParam("fee", "Initial protocol fee in ETH (overrides governance calc)")
    .addOptionalParam("pool", "Underwriter Pool name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await deployProtection({
            ...taskArgs,
            minBuffer: taskArgs.minbuffer
        });
    });

gbufrScope.task("topup-fee", "Top up the protocol fee bucket of a GhostBuffer")
    .addParam("gbufr", "GhostBuffer name")
    .addParam("amount", "Amount of ETH to top up")
    .addOptionalParam("actor", "Signer name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { topupProtocolFee } = require("../scripts/actors/bot");
        await topupProtocolFee(taskArgs);
    });

gbufrScope.task("link", "Link a loan to a GhostBuffer")
    .addParam("loan", "Loan name")
    .addParam("gbufr", "GhostBuffer name")
    .addOptionalParam("actor", "Signer name (optional, defaults to loan owner)")
    .addParam("scenario", "Path to scenario JSON file")
    .addFlag("v", "Show detailed transaction events")
    .setAction(async (taskArgs) => {
        await protectVault(taskArgs);
    });

gbufrScope.task("execute", "Trigger a top-up (rescue) transaction")
    .addParam("loan", "Loan name")
    .addOptionalParam("actor", "Bot signer name")
    .addParam("scenario", "Path to scenario JSON file")
    .addFlag("v", "Show detailed transaction events")
    .setAction(async (taskArgs) => {
        await topup(taskArgs);
    });

gbufrScope.task("exit", "Reclaim underwriter capital after protection expiry (Standard)")
    .addParam("loan", "Loan name")
    .addOptionalParam("actor", "Signer name (optional)")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { exitProtection } = require("../scripts/actors/bot");
        await exitProtection(taskArgs);
    });

gbufrScope.task("emergency-exit", "Reclaim capital via strategy if vault is stressed at expiry")
    .addParam("loan", "Loan name")
    .addOptionalParam("data", "Extra data for strategy", "0x")
    .addOptionalParam("actor", "Signer name (optional)")
    .addParam("scenario", "Path to scenario JSON file")
    .addFlag("v", "Show detailed transaction events")
    .setAction(async (taskArgs) => {
        const { emergencyExit } = require("../scripts/actors/bot");
        await emergencyExit(taskArgs);
    });

gbufrScope.task("deploy-strategy", "Deploy a recovery strategy contract")
    .addParam("name", "Name of the strategy contract (e.g. SimpleDiscountRecoveryStrategy)")
    .addParam("scenario", "Path to scenario JSON file")
    .addOptionalParam("actor", "Signer name (optional)")
    .setAction(async (taskArgs) => {
        const { deployStrategy } = require("../scripts/actors/deploy-strategy");
        await deployStrategy(taskArgs);
    });

// --- Pool Scope ---

poolScope.task("deploy", "Deploy a new InstantUnderwriterPool")
    .addParam("name", "Name of the pool")
    .addParam("actor", "Manager name")
    .addOptionalParam("asset", "Asset name (DAI, WETH)", "DAI")
    .addOptionalParam("strategy", "Predefined recovery strategy name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { deployPool } = require("../scripts/actors/pool");
        await deployPool(taskArgs);
    });

poolScope.task("stake", "Stake DAI into the pool")
    .addParam("name", "Name of the pool")
    .addParam("actor", "Underwriter name")
    .addParam("amount", "Amount of DAI to stake")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { stakeInPool } = require("../scripts/actors/pool");
        await stakeInPool(taskArgs);
    });

poolScope.task("fund", "Request liquidity for a vault from a pool")
    .addParam("name", "Name of the pool")
    .addParam("actor", "Borrower name")
    .addParam("amount", "Buffer amount to request (DAI)")
    .addParam("duration", "Duration in seconds")
    .addOptionalParam("loan", "Loan name")
    .addOptionalParam("gbufr", "Gbufr name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs: any) => {
        const { buyProtectionFromPool } = require("../scripts/actors/pool");
        await buyProtectionFromPool(taskArgs);
    });

poolScope.task("withdraw-fees", "Withdraw accrued fees from the pool")
    .addOptionalParam("actor", "Actor name", "Bob_S1")
    .addOptionalParam("scenario", "Scenario file", "scenarios/run-scenario-1.json")
    .addOptionalParam("name", "Pool name", "MainPool")
    .setAction(async (taskArgs: any) => {
        const { withdrawFeesFromPool } = require("../scripts/actors/pool");
        await withdrawFeesFromPool(taskArgs);
    });

poolScope.task("withdraw-stake", "Withdraw deposited stake from the pool")
    .addOptionalParam("actor", "Actor name", "Bob_S1")
    .addOptionalParam("scenario", "Scenario file", "scenarios/run-scenario-1.json")
    .addOptionalParam("name", "Pool name", "MainPool")
    .addParam("amount", "Amount to withdraw")
    .setAction(async (taskArgs: any) => {
        const { withdrawStakeFromPool } = require("../scripts/actors/pool");
        await withdrawStakeFromPool(taskArgs);
    });

// --- Oracle Scope ---

oracleScope.task("update", "Simulate market price changes")
    .addOptionalParam("price", "Absolute target price")
    .addOptionalParam("drop", "Percentage drop")
    .addOptionalParam("increase", "Percentage increase")
    .addOptionalParam("scenario", "Path to scenario JSON file (for recording)")
    .setAction(async (taskArgs) => {
        await updatePrice(taskArgs);
    });

oracleScope.task("forward", "Fast-forward time on the local network")
    .addParam("seconds", "Number of seconds to jump forward")
    .setAction(async (taskArgs) => {
        const { fastForward } = require("../scripts/actors/oracle");
        await fastForward(taskArgs);
    });

// --- Internal/Utility Tasks (Loan) ---

loanScope.task("open", "Open a new MakerDAO Vault (Loan)")
    .addParam("name", "Name of the loan")
    .addOptionalParam("eth", "Amount of ETH to deposit", "1.0")
    .addOptionalParam("dai", "Amount of DAI to draw", "100")
    .addOptionalParam("actor", "Actor name (signer)")
    .addOptionalParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await openVault(taskArgs);
    });

loanScope.task("introspect", "Comprehensive health and state report of a loan")
    .addParam("loan", "Name of the loan")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await introspectLoan(taskArgs);
    });

loanScope.task("reclaim", "Reclaim a vault if protection activation failed")
    .addParam("actor", "Borrower name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { reclaimVault } = require("../scripts/actors/loan-reclaim");
        await reclaimVault(taskArgs);
    });

// --- Internal/Utility Tasks (Peglock) ---

peglockScope.task("check", "Check Health Factor for a protected vault")
    .addParam("loan", "Loan name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { checkHf } = require("../scripts/actors/bot");
        await checkHf(taskArgs);
    });

peglockScope.task("compute", "Calculate ETH needed for vault restoration")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await computeTopup(taskArgs);
    });

// --- Internal/Utility Tasks (Buffer) ---

bufferScope.task("deposit", "Deposit ETH into the Ghost Buffer (for rescue liquidity)")
    .addOptionalParam("actor", "Signer name (defaults to borrower)")
    .addParam("borrower", "Vault owner's name")
    .addParam("amount", "Amount of ETH to deposit")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        await depositIntoBuffer(taskArgs);
    });

bufferScope.task("withdraw", "Withdraw funds from a Ghost Buffer if activation failed")
    .addOptionalParam("actor", "Signer name (defaults to underwriter/bot)")
    .addParam("borrower", "Vault owner's name")
    .addParam("scenario", "Path to scenario JSON file")
    .setAction(async (taskArgs) => {
        const { withdrawFromBuffer } = require("../scripts/actors/buffer-withdraw");
        await withdrawFromBuffer(taskArgs);
    });

// --- Morpho Scope ---

morphoScope.task("open", "Open a new Morpho Blue position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "cbETH amount", "10")
    .addOptionalParam("debt", "USDC amount", "20000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openMorphoPosition } = require("../scripts/actors/morpho-sim");
        await openMorphoPosition(taskArgs);
    });

morphoScope.task("introspect", "Check Morpho position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectMorphoLoan } = require("../scripts/actors/morpho-sim");
        await introspectMorphoLoan(taskArgs);
    });

morphoScope.task("deploy", "Deploy Morpho protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.1")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployMorphoProtection } = require("../scripts/actors/morpho-sim");
        await deployMorphoProtection(taskArgs);
    });

morphoScope.task("execute", "Execute Morpho protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupMorpho } = require("../scripts/actors/morpho-sim");
        await topupMorpho(taskArgs);
    });

// --- Aave Scope ---

aaveScope.task("open", "Open a new Aave V3 position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "WETH amount", "10")
    .addOptionalParam("debt", "Debt amount (simulated)", "15000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openAavePosition } = require("../scripts/actors/aave-sim");
        await openAavePosition(taskArgs);
    });

aaveScope.task("introspect", "Check Aave position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectAaveLoan } = require("../scripts/actors/aave-sim");
        await introspectAaveLoan(taskArgs);
    });

aaveScope.task("deploy", "Deploy Aave protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.2")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployAaveProtection } = require("../scripts/actors/aave-sim");
        await deployAaveProtection(taskArgs);
    });

aaveScope.task("execute", "Execute Aave protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupAave } = require("../scripts/actors/aave-sim");
        await topupAave(taskArgs);
    });

// --- Compound Scope ---

compoundScope.task("open", "Open a new Compound III position")
    .addParam("actor", "Borrower name")
    .addOptionalParam("collateral", "WETH amount", "10")
    .addOptionalParam("debt", "Debt amount (simulated)", "15000")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { openCompoundPosition } = require("../scripts/actors/compound-sim");
        await openCompoundPosition(taskArgs);
    });

compoundScope.task("introspect", "Check Compound position health")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { introspectCompoundLoan } = require("../scripts/actors/compound-sim");
        await introspectCompoundLoan(taskArgs);
    });

compoundScope.task("deploy", "Deploy Compound protection contract")
    .addParam("borrower", "Borrower name")
    .addOptionalParam("targetHf", "Target Health Factor", "1.1")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { deployCompoundProtection } = require("../scripts/actors/compound-sim");
        await deployCompoundProtection(taskArgs);
    });

compoundScope.task("execute", "Execute Compound protection (rescue)")
    .addParam("borrower", "Borrower name")
    .addParam("scenario", "Scenario path")
    .setAction(async (taskArgs) => {
        const { topupCompound } = require("../scripts/actors/compound-sim");
        await topupCompound(taskArgs);
    });
